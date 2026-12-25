'use strict';

const js = require('@eslint/js');
const globals = require('globals');

const appGlobals = {
  MnarahI18n: 'readonly',
  MnarahStorage: 'readonly',
  MnarahApiClient: 'readonly',
  MnarahAdhkarService: 'readonly',
  MnarahAudioPlayer: 'readonly',
  MnarahAuth: 'readonly',
  MnarahLocation: 'readonly',
  MnarahCities: 'readonly',
  MnarahPrayer: 'readonly',
  MnarahNative: 'readonly',
  MnarahCounter: 'readonly',
  MnarahAnimations: 'readonly',
  MnarahSearch: 'readonly',
  MnarahSettings: 'readonly',
  MnarahNotifications: 'readonly',
  MnarahAdhan: 'readonly',
  MnarahSync: 'readonly',
  MnarahDisplayLogic: 'readonly',
  adhan: 'readonly'
};

module.exports = [
  {
    ignores: [
      'node_modules/**',
      'www/**',
      'js/vendor/**',
      'android/**',
      'ios/**',
      'coverage/**',
      'Mnarah-Release.zip'
    ]
  },
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ...globals.serviceworker,
        ...globals.node,
        ...appGlobals
      }
    },
    rules: {
      ...js.configs.recommended.rules,
      // Existing browser modules intentionally expose globals to one another.
      // Keep undefined identifiers and unreachable code as hard failures.
      'no-undef': 'error',
      'no-unreachable': 'error',
      'no-dupe-keys': 'error',
      'no-constant-condition': ['error', { checkLoops: false }],
      'valid-typeof': 'error',
      'no-unused-vars': 'off'
    }
  }
];
