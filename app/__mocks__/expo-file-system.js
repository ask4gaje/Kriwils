// Modul native tidak tersedia di Jest.
module.exports = {
  File: class File {
    constructor(uri) {
      this.uri = uri;
    }
  },
};
