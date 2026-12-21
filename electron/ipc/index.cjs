// Wires every request group to the shared bridge.
const groups = [
  require('./launcher.cjs'),
  require('./accounts.cjs'),
  require('./instances.cjs'),
  require('./content.cjs'),
  require('./servers.cjs'),
  require('./skins.cjs'),
  require('./screenshots.cjs')
];
module.exports = function registerAll(bridge, ctx) { for (const register of groups) register(bridge, ctx); };
