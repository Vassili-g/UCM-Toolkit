/** Le menu du banc ne démarre aucun écouteur ni écran du plugin normal. */
if (figma.command === 'banc-p48') {
  const { lancerLeBanc } = require('./banc/index') as typeof import('./banc/index');
  void lancerLeBanc();
} else {
  require('./code');
}
