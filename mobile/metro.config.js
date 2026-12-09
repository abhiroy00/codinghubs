const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
// The web and native readers use the same approved diagram definitions, without copying teaching content.
config.watchFolders = [...config.watchFolders, path.resolve(__dirname, '../frontend/src/learning')]

module.exports = config
