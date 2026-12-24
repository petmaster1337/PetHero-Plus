// Exercise the installed Expo Router against the actual app paths and layout
// settings. Native screens need not be mounted to resolve the route tree.
process.env.NODE_ENV = 'production';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const path = require('node:path');
const { getRoutes } = require('expo-router/build/getRoutes');
const { getReactNavigationConfig } = require('expo-router/build/getReactNavigationConfig');
const app = path.resolve(__dirname, '../app');

function context(key) {
  const route = { default: function Screen() {} };
  if (!key.endsWith('_layout.tsx')) return route;
  const source = ts.createSourceFile(key, fs.readFileSync(path.join(app, key), 'utf8'),
    ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const decl of statement.declarationList.declarations) {
      if (decl.name.getText() !== 'unstable_settings') continue;
      route.unstable_settings = {};
      for (const property of decl.initializer.properties) {
        if (property.name?.getText() === 'initialRouteName') {
          route.unstable_settings.initialRouteName = property.initializer.text;
        }
      }
    }
  }
  return route;
}
context.keys = () => fs.readdirSync(app, {recursive:true})
  .filter(p => /\.[jt]sx?$/.test(p)).map(p => './'+p.split(path.sep).join('/'));

for (const platform of ['ios','android']) {
  const options = {platform, skipGenerated:true, preserveRedirectAndRewrites:true};
  const tree = getRoutes(context, {...options, ignoreEntryPoints:true});
  const config = getReactNavigationConfig(tree, true);
  assert(Object.hasOwn(config.screens, config.initialRouteName),
    platform + ': unknown initial screen ' + config.initialRouteName + ', expected one of ' + Object.keys(config.screens).join(', '));
  assert.equal(config.initialRouteName, 'index');
  assert.equal(config.screens.index, '');
  for (const name of ['initial', 'loginScreen','explore','studio']) {
    assert(Object.hasOwn(config.screens['(auth)'].screens, name));
  }
  assert(Object.hasOwn(config.screens['(tabs)'].screens,'petStore'));
  getRoutes(context, options);
  console.log('PASS ' + platform + ' launch and guest routes');
}
