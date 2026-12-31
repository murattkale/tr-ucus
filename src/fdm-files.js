export const FDM_FILES = ['aircraft/c172tr/c172tr.xml', 'engine/io320tr.xml', 'engine/prop75tr.xml', 'aircraft/f16tr/f16tr.xml', 'engine/f16trm.xml', 'aircraft/b738tr/b738tr.xml', 'engine/b738trm.xml', 'engine/direct.xml'];
export function mountFdm(FS, files) { // files: {yol: metin}
  for (const [p, text] of Object.entries(files)) {
    FS.mkdirTree('/fdm/' + p.slice(0, p.lastIndexOf('/')));
    FS.writeFile('/fdm/' + p, text);
  }
  FS.mkdirTree('/fdm/systems');
}
