const { merge } = require('webpack-merge');
const common = require('./webpack.common.js');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyPlugin = require('copy-webpack-plugin');

module.exports = merge(common, {
  mode: 'production',
  plugins: [
    // Pages already include their own <script> tag, so don't inject a second copy
    new HtmlWebpackPlugin({
      template: './index.html',
      inject: false,
    }),
    new HtmlWebpackPlugin({
      template: './registry.html',
      filename: 'registry.html',
      inject: false,
    }),
    new HtmlWebpackPlugin({
      template: './list.html',
      filename: 'list.html',
      inject: false,
    }),
    new HtmlWebpackPlugin({
      template: './lists.html',
      filename: 'lists.html',
      inject: false,
    }),
    new CopyPlugin({
      patterns: [
        { from: 'img', to: 'img' },
        { from: 'css', to: 'css' },
        { from: 'js/vendor', to: 'js/vendor' },
        { from: 'icon.svg', to: 'icon.svg' },
        { from: 'favicon.ico', to: 'favicon.ico' },
        { from: 'robots.txt', to: 'robots.txt' },
        { from: 'icon.png', to: 'icon.png' },
        { from: '404.html', to: '404.html' },
        { from: 'site.webmanifest', to: 'site.webmanifest' },
      ],
    }),
  ],
});
