// Microsoft sign-in and the offline profile.
module.exports = function registerAccounts({ bind }, ctx) {
  bind('beginLogin', () => ctx.auth.begin());
  bind('cancelLogin', () => ctx.auth.cancel());
  bind('logout', () => ctx.auth.logout());
  bind('useOffline', name => ctx.auth.useOffline(name));
  bind('useMicrosoft', () => ctx.auth.useMicrosoft());
  bind('switchAccount', id => ctx.auth.switchAccount(id));
  bind('removeAccount', id => ctx.auth.removeAccount(id));
};
