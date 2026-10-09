const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

/**
 * react-native-svg-transformer turns each .svg into its own component module,
 * and that transform does not run under Jest.
 *
 * A single shared mock would collapse every icon into one identity, hiding
 * whether a component picked the right glyph, so each file becomes a distinct
 * component named after it and tagged with a testID.
 */
const SELF_HASH = crypto
  .createHash('sha1')
  .update(fs.readFileSync(__filename))
  .digest('hex');

module.exports = {
  process(_source, filename) {
    const name = path.basename(filename, '.svg');
    const code = [
      "const React = require('react');",
      "const { View } = require('react-native');",
      'function SvgIcon(props) {',
      `  return React.createElement(View, { testID: ${JSON.stringify(
        `svg-${name}`,
      )}, ...props });`,
      '}',
      `SvgIcon.displayName = ${JSON.stringify(name)};`,
      'module.exports = { __esModule: true, default: SvgIcon };',
    ].join('\n');

    return { code };
  },
  // Hashing this file keeps a stale transform from surviving an edit to it.
  getCacheKey(_source, filename) {
    return `${filename}:${SELF_HASH}`;
  },
};
