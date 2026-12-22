/* eslint-disable @typescript-eslint/no-var-requires */
const fs = require('fs');
const os = require('os');
const path = require('path');

/** The slice of expo-file-system the app uses, on a temp folder. */
module.exports = function fakeFileSystem() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gymos-test-'));
  const toPath = (x) => (typeof x === 'string' ? x : x.uri).replace('file://', '');

  class Entry {
    constructor(...parts) {
      this.path = path.join(...parts.map(toPath));
      this.uri = `file://${this.path}`;
      this.name = path.basename(this.path);
    }
  }
  class Directory extends Entry {
    get exists() {
      return fs.existsSync(this.path);
    }
    create() {
      fs.mkdirSync(this.path, { recursive: true });
    }
    list() {
      return fs.readdirSync(this.path).map((n) => new File(this, n));
    }
  }
  class File extends Entry {
    get exists() {
      return fs.existsSync(this.path);
    }
    get size() {
      return fs.statSync(this.path).size;
    }
    create({ overwrite } = {}) {
      fs.writeFileSync(this.path, '', { flag: overwrite ? 'w' : 'wx' });
    }
    write(content) {
      fs.writeFileSync(this.path, content);
    }
    delete() {
      fs.unlinkSync(this.path);
    }
    open() {
      const fd = fs.openSync(this.path, 'r+');
      return {
        offset: 0,
        readBytes(length) {
          const buf = new Uint8Array(length);
          const n = fs.readSync(fd, buf, 0, length, this.offset);
          this.offset += n;
          return buf.slice(0, n);
        },
        writeBytes(bytes) {
          this.offset += fs.writeSync(fd, bytes, 0, bytes.length, this.offset);
        },
        close: () => fs.closeSync(fd),
      };
    }
  }
  const Paths = {
    cache: new Directory(root, 'cache'),
    document: new Directory(root, 'document'),
  };
  Paths.cache.create();
  Paths.document.create();
  return { File, Directory, Paths };
};
