// Saved multiplayer servers and their live status.
const { ping } = require('../core/serverping.cjs');

module.exports = function registerServers({ bind }, ctx) {
  const changed = result => { ctx.emit('data'); return result; };
  bind('listServers', () => ctx.servers.list());
  bind('addServer', async value => changed(await ctx.servers.add(value || {})));
  bind('updateServer', async (id, value) => changed(await ctx.servers.update(id, value || {})));
  bind('removeServer', async id => changed(await ctx.servers.remove(id)));
  bind('moveServer', async (id, offset) => changed(await ctx.servers.move(id, Number(offset) || 0)));
  bind('pingServer', async address => {
    try { return await ping(address); }
    catch (error) { return { online: false, error: ctx.tr(error.message) }; }
  });
};
