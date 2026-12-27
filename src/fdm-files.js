export const FDM_FILES = ['aircraft/c172tr/c172tr.xml', 'engine/io320tr.xml', 'engine/prop75tr.xml'];
export function mountFdm(FS, files) { // files: {yol: metin}
  for (const [p, text] of Object.entries(files)) {
    FS.mkdirTree('/fdm/' + p.slice(0, p.lastIndexOf('/')));
    FS.writeFile('/fdm/' + p, text);
  }
  FS.mkdirTree('/fdm/systems');
}
