// Test stand-in for @expo/vector-icons: renders the glyph name, avoids the native font loader.
const React = require('react');
const { Text } = require('react-native');

function Ionicons({ name }) {
  return React.createElement(Text, null, name);
}
module.exports = { Ionicons };
