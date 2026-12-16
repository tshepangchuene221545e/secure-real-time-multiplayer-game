require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const expect = require('chai');
const socket = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
// Import the Player and Collectible classes
let Player;
let Collectible;

const fccTestingRoutes = require('./routes/fcctesting.js');
const runner = require('./test-runner.js');

const app = express();
// Prevent MIME type sniffing
app.use(helmet.noSniff());

// Enable legacy XSS protection header
app.use(helmet.xssFilter());

// Disable browser caching
app.use(helmet.noCache());

// Set the required X-Powered-By header
app.use(helmet.hidePoweredBy({
    setTo: 'PHP 7.4.3'
}));

// Store all connected players
const players = {};

// Store collectible items
const collectibles = [];

app.use('/public', express.static(process.cwd() + '/public'));
app.use('/assets', express.static(process.cwd() + '/assets'));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

//For FCC testing purposes and enables user to connect from outside the hosting platform
app.use(cors({origin: '*'})); 

// Index page (static HTML)
app.route('/')
  .get(function (req, res) {
    res.sendFile(process.cwd() + '/views/index.html');
  }); 

//For FCC testing purposes
fccTestingRoutes(app);
    
// 404 Not Found Middleware
app.use(function(req, res, next) {
  res.status(404)
    .type('text')
    .send('Not Found');
});

const portNum = process.env.PORT || 3000;

// Set up server and tests
const server = app.listen(portNum, () => {
  console.log(`Listening on port ${portNum}`);
  if (process.env.NODE_ENV==='test') {
    console.log('Running Tests...');
    setTimeout(function () {
      try {
        runner.run();
      } catch (error) {
        console.log('Tests are not valid:');
        console.error(error);
      }
    }, 1500);
  }
});
// Initialize Socket.io
const io = socket(server);
// Update game state and player rankings
function broadcastGameState() {

    const allPlayers = Object.values(players);

    const rankedPlayers = allPlayers.map(player => ({
        id: player.id,
        x: player.x,
        y: player.y,
        score: player.score,
        rank: player.calculateRank(allPlayers)
    }));

    io.emit('gameState', {
        players: rankedPlayers,
        collectibles: collectibles
    });
}

// Load Player and Collectible classes
Promise.all([
    import('./public/Player.mjs'),
    import('./public/Collectible.mjs')
]).then(([playerModule, collectibleModule]) => {

    Player = playerModule.default;
    Collectible = collectibleModule.default;
    // Create 5 collectible items
for (let i = 0; i < 5; i++) {

    const collectible = new Collectible({
        id: `coin-${i}`,
        x: Math.floor(Math.random() * 490),
        y: Math.floor(Math.random() * 390),
        value: 10
    });

    // Store the collectible
    collectibles.push(collectible);
}

    // Listen for player connections
    io.on('connection', (socket) => {
    console.log('Player connected:', socket.id);

// Create a new player using the Player class
const player = new Player({
    id: socket.id,
    x: Math.floor(Math.random() * 500),
    y: Math.floor(Math.random() * 400),
    score: 0
});

    // Store the player
    players[socket.id] = player;
// Limit movement requests to one every 50 milliseconds
let lastMoveTime = 0;
const MOVE_INTERVAL = 50;

// Handle player movement
socket.on('move', (direction) => {

    // Check time between movement requests
    const now = Date.now();

    if (now - lastMoveTime < MOVE_INTERVAL) {
        return;
    }

    lastMoveTime = now;


    // Only allow valid directions
    const validDirections = [
        'up',
        'down',
        'left',
        'right'
    ];

    if (!validDirections.includes(direction)) {
        return;
    }

    // Get the connected player
    const currentPlayer = players[socket.id];

    if (!currentPlayer) {
        return;
    }

    // Move the player by 5 pixels
    currentPlayer.movePlayer(direction, 5);

    // Keep the player inside the game boundaries
    currentPlayer.x = Math.max(
        0,
        Math.min(480, currentPlayer.x)
    );

    currentPlayer.y = Math.max(
        0,
        Math.min(380, currentPlayer.y)
    );
    // Check if the player collects an item
for (let i = collectibles.length - 1; i >= 0; i--) {

    const item = collectibles[i];

    // Check collision between player and collectible
    if (currentPlayer.collision(item)) {

        // Increase player's score
        currentPlayer.score += item.value;

        // Remove the collected item
        collectibles.splice(i, 1);
        // Create a replacement collectible
const newCollectible = new Collectible({
    id: `coin-${Date.now()}-${Math.random()}`,
    x: Math.floor(Math.random() * 490),
    y: Math.floor(Math.random() * 390),
    value: 10
});

// Add the new collectible to the game
collectibles.push(newCollectible);

        console.log(
            `Player ${currentPlayer.id} scored! Total: ${currentPlayer.score}`
        );
    }
}

// Update all players and rankings
broadcastGameState();
});

// Update rankings when a player connects
broadcastGameState();

    // Handle player disconnection
    socket.on('disconnect', () => {
        console.log('Player disconnected:', socket.id);

        // Remove disconnected player
        delete players[socket.id];

// Update rankings after a player disconnects
broadcastGameState();
    });
    });
}).catch((error) => {
    console.error('Failed to load Player class:', error);
});

module.exports = app; // For testing