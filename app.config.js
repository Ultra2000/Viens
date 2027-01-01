const { withAndroidManifest } = require('expo/config-plugins');

/** Android refuse les adresses en http : on les autorise, sinon l'app ne joindrait pas l'API lancée sur le PC. */
function withHttpAllowed(config) {
  return withAndroidManifest(config, (c) => {
    c.modResults.manifest.application[0].$['android:usesCleartextTraffic'] = 'true';
    return c;
  });
}

/** Les liens partagés d'un autre site ouvrent l'app, à la place de ceux de kichill.com. */
function withLinkHost(config, host) {
  return JSON.parse(JSON.stringify(config).replaceAll('applinks:kichill.com', `applinks:${host}`).replaceAll('"host":"kichill.com"', `"host":"${host}"`));
}

/**
 * La configuration reste dans app.json. Deux profils d'essai d'eas.json la modifient :
 * « wifi » (WIFI_TEST), relié à l'API du PC, et « preview » (LINK_HOST), relié au site d'essai.
 */
module.exports = ({ config }) => {
  const { WIFI_TEST, LINK_HOST } = process.env;
  const linked = LINK_HOST ? withLinkHost(config, LINK_HOST) : config;
  return WIFI_TEST === '1' ? withHttpAllowed(linked) : linked;
};
