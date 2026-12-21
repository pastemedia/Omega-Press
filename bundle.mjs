import * as R from "resedit";
import fs from "node:fs";
const dir = "build/win/";
const exe = R.NtExecutable.from(fs.readFileSync(dir + "electron.exe"), {
  ignoreCert: true,
});
const res = R.NtExecutableResource.from(exe);
const icons = R.Data.IconFile.from(fs.readFileSync("icon.ico")).icons.map(
  (x) => x.data,
);
for (const g of R.Resource.IconGroupEntry.fromEntries(res.entries))
  R.Resource.IconGroupEntry.replaceIconsForResource(
    res.entries,
    g.id,
    g.lang,
    icons,
  );
for (const vi of R.Resource.VersionInfo.fromEntries(res.entries)) {
  vi.setFileVersion(4, 0, 0, 0, 1033);
  vi.setProductVersion(4, 0, 0, 0, 1033);
  vi.setStringValues(
    { lang: 1033, codepage: 1200 },
    {
      FileDescription: "Folio Press Pro",
      ProductName: "Folio Press Pro",
      CompanyName: "Folio Press Pro",
      OriginalFilename: "FolioPress.exe",
      InternalName: "FolioPress",
    },
  );
  vi.outputToResourceEntries(res.entries);
}
res.outputResource(exe);
fs.writeFileSync(dir + "FolioPress.exe", Buffer.from(exe.generate()));
fs.cpSync("app", dir + "resources/app", { recursive: true });
fs.copyFileSync("LICENSE", dir+"FolioPress-LICENSE.txt");
const modules = [
  "@fontsource/ibm-plex-sans",
  "@fontsource/noto-serif-bengali",
  "@fontsource/noto-sans-meetei-mayek",
  "@fontsource/source-serif-4",
  "react",
  "react-dom",
  "scheduler",
  "lucide-react",
  "utif",
  "pako",
  "fflate",
  "hyphen",
  "pdf-lib",
  "@pdf-lib/upng",
  "@pdf-lib/standard-fonts",
];
fs.writeFileSync(
  dir + "ThirdParty.txt",
  modules
    .map(
      (m) =>
        m +
        "\n" +
        fs.readFileSync(
          "node_modules/" +
            m +
            (fs.existsSync("node_modules/" + m + "/LICENSE")
              ? "/LICENSE"
              : "/LICENSE.md"),
          "utf8",
        ),
    )
    .join("\n\n"),
);
const paths = fs
  .readdirSync(dir, { recursive: true })
  .filter(
    (p) => !p.endsWith("electron.exe") && !p.endsWith("default_app.asar"),
  );
fs.writeFileSync(
  "build/remove.nsh",
  paths
    .reverse()
    .map(
      (p) =>
        (fs.statSync(dir + p).isDirectory() ? "RMDir" : "Delete") +
        ' "$INSTDIR\\' +
        p.replaceAll("/", "\\") +
        '"',
    )
    .join("\n") + "\n",
);
