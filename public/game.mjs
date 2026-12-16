import Player from './Player.mjs';
import Collectible from './Collectible.mjs';

const socket = io();
const canvas = document.getElementById('game-window');
const context = canvas.getContext('2d');
// Listen for keyboard input
document.addEventListener('keydown', (event) => {
    let direction;

    switch (event.key.toLowerCase()) {
        case 'w':
        case 'arrowup':
            direction = 'up';
            break;

        case 's':
        case 'arrowdown':
            direction = 'down';
            break;

        case 'a':
        case 'arrowleft':
            direction = 'left';
            break;

        case 'd':
        case 'arrowright':
            direction = 'right';
            break;

        default:
            return;
    }

    // Prevent arrow keys from scrolling the page
    event.preventDefault();

    // Send movement direction to the server
    socket.emit('move', direction);
});

// Draw all players and collectibles on the canvas
function drawGame(players, collectibles) {

    // Clear the canvas before drawing
    context.clearRect(0, 0, canvas.width, canvas.height);

    // Draw players
    players.forEach(player => {
        context.fillStyle = 'blue';

        context.fillRect(
            player.x,
            player.y,
            20,
            20
        );
    });

    // Draw collectible items
    collectibles.forEach(item => {
        context.fillStyle = 'gold';

        context.fillRect(
            item.x,
            item.y,
            10,
            10
        );
    });
}

// Receive updated game data from the server
socket.on('gameState', (data) => {
    const players = data.players || [];
    const collectibles = data.collectibles || [];

    // Update the game screen
    drawGame(players, collectibles);
    drawLeaderboard(players);

});

// Display the player leaderboard
function drawLeaderboard(players) {

    // Sort players by highest score
    const sortedPlayers = [...players].sort(
        (a, b) => b.score - a.score
    );

    // Set text appearance
    context.fillStyle = 'black';
    context.font = '14px Arial';

    // Leaderboard heading
    context.fillText('LEADERBOARD', 10, 20);

    // Display each player's score and rank
    sortedPlayers.forEach((player, index) => {

        const text = `Player ${index + 1}: Score ${player.score} | ${player.rank}`;

        context.fillText(
            text,
            10,
            40 + index * 20
        );
    });
}