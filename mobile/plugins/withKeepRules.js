// Regras do R8 para o build de release (o template do Expo SDK 58 liga a minificação).
// O push (FCM) traz o WorkManager, que abre o banco Room por reflexão
// (WorkDatabase_Impl). Sem estas regras o R8 remove ou renomeia essas classes
// e o app fecha ao abrir.
const fs = require("node:fs");
const path = require("node:path");
const { withDangerousMod } = require("expo/config-plugins");

const MARKER = "# ponto-helo: WorkManager e Room";
const RULES = `
${MARKER}
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep class androidx.work.impl.WorkDatabase { *; }
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
-keepnames class androidx.work.** { *; }
-keepnames class androidx.room.** { *; }
`;

module.exports = function withKeepRules(config) {
  return withDangerousMod(config, [
    "android",
    (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, "app", "proguard-rules.pro");
      const current = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
      if (!current.includes(MARKER)) fs.writeFileSync(file, current + RULES);
      return cfg;
    },
  ]);
};
