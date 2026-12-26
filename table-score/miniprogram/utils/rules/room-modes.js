// 来源 dist/room-modes.js，由 scripts/sync-miniprogram.mjs 同步。
const {identityModes} = require('./identity-rules');

const roomModes = {
  ...identityModes,
  dice: {title:'大话骰', path:'/games/dice', image:'catalog-dice.svg'}
};

module.exports = { roomModes };
