import express from "express";
import path from "path";
import fs from "fs-extra";
import { createServer as createViteServer } from "vite";
import bodyParser from "body-parser";
import cors from "cors";
import AdmZip from "adm-zip";
import { spawn, ChildProcess } from "child_process";

async function startServer() {
  const app = express();
  const PORT = 3000;
  const ROOT_DIR = process.cwd();
  
  app.use(cors());
  app.use(bodyParser.json());

  let minecraftProcess: ChildProcess | null = null;
  let startTime: number | null = null;

  // Paths
  const PATHS = {
    props: path.join(ROOT_DIR, "server.properties"),
    worlds: path.join(ROOT_DIR, "worlds"),
    versions: path.join(ROOT_DIR, "versions"),
    bp: path.join(ROOT_DIR, "behavior_packs"),
    rp: path.join(ROOT_DIR, "resource_packs"),
    exe: path.join(ROOT_DIR, "bedrock_server.exe"),
    bans: path.join(ROOT_DIR, "banned-players.json"),
    whitelist: path.join(ROOT_DIR, "allowlist.json"),
    permissions: path.join(ROOT_DIR, "permissions.json"),
  };

  // Ensure directories
  await fs.ensureDir(PATHS.versions);
  await fs.ensureDir(PATHS.worlds);
  await fs.ensureDir(PATHS.bp);
  await fs.ensureDir(PATHS.rp);

  // --- API ROUTES ---

  // 1. Server Status & Control
  app.get("/api/status", (req, res) => {
    res.json({
      running: minecraftProcess !== null && !minecraftProcess.killed,
      uptime: startTime ? Math.floor((Date.now() - startTime) / 1000) : 0,
      players: 0, // In a real scenario, we'd parse the logs for "Player connected"
    });
  });

  app.post("/api/server/start", async (req, res) => {
    if (minecraftProcess) return res.status(400).json({ error: "Server already running" });
    
    // Check if exe exists
    if (!fs.existsSync(PATHS.exe)) {
      return res.status(500).json({ error: "bedrock_server.exe not found. Please upload server files." });
    }

    try {
      minecraftProcess = spawn(PATHS.exe, { cwd: ROOT_DIR, stdio: 'pipe' });
      startTime = Date.now();
      
      minecraftProcess.on('exit', () => {
        minecraftProcess = null;
        startTime = null;
      });

      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/server/stop", (req, res) => {
    if (!minecraftProcess) return res.json({ success: true });
    minecraftProcess.kill();
    res.json({ success: true });
  });

  // 2. Properties Management
  app.get("/api/config", async (req, res) => {
    if (!fs.existsSync(PATHS.props)) return res.json({});
    const content = await fs.readFile(PATHS.props, "utf-8");
    const config: Record<string, string> = {};
    content.split("\n").forEach(line => {
      if (line.trim().startsWith("#") || !line.includes("=")) return;
      const [key, ...val] = line.split("=");
      config[key.trim()] = val.join("=").trim();
    });
    res.json(config);
  });

  app.post("/api/config", async (req, res) => {
    const config = req.body;
    let content = "# Bedrock Server Properties\n";
    for (const [key, val] of Object.entries(config)) {
      content += `${key}=${val}\n`;
    }
    await fs.writeFile(PATHS.props, content);
    res.json({ success: true });
  });

  // 3. Version Switcher
  app.get("/api/versions", async (req, res) => {
    const folders = await fs.readdir(PATHS.versions);
    res.json(folders);
  });

  app.post("/api/versions/switch", async (req, res) => {
    const { version } = req.body;
    const versionPath = path.join(PATHS.versions, version);
    
    if (!fs.existsSync(versionPath)) return res.status(404).json({ error: "Version not found" });
    if (minecraftProcess) return res.status(400).json({ error: "Stop server first" });

    // Backup worlds
    const worldsBackup = path.join(ROOT_DIR, "worlds_temp");
    if (fs.existsSync(PATHS.worlds)) await fs.move(PATHS.worlds, worldsBackup);

    // Clear root files (except some dirs)
    const files = await fs.readdir(ROOT_DIR);
    for (const file of files) {
      if (["versions", "worlds_temp", "node_modules", "src", "dist", "package.json", "server.ts", "vite.config.ts"].includes(file)) continue;
      await fs.remove(path.join(ROOT_DIR, file));
    }

    // Copy new files
    await fs.copy(versionPath, ROOT_DIR);

    // Update config with active version
    const currentProps = await fs.readFile(PATHS.props, "utf-8").catch(() => "");
    let lines = currentProps.split("\n");
    if (!lines.some(l => l.startsWith("version="))) {
      lines.push(`version=${version}`);
    } else {
      lines = lines.map(l => l.startsWith("version=") ? `version=${version}` : l);
    }
    await fs.writeFile(PATHS.props, lines.join("\n"));

    // Restore worlds
    if (fs.existsSync(worldsBackup)) {
      await fs.remove(PATHS.worlds);
      await fs.move(worldsBackup, PATHS.worlds);
    }

    res.json({ success: true });
  });

  // 4. Mod Management
  app.get("/api/mods", async (req, res) => {
    const list = [];
    const scan = async (dir: string, type: 'bp' | 'rp') => {
      if (!fs.existsSync(dir)) return;
      const folders = await fs.readdir(dir);
      for (const f of folders) {
        const manifestPath = path.join(dir, f, "manifest.json");
        if (fs.existsSync(manifestPath)) {
          const m = await fs.readJson(manifestPath);
          list.push({
            name: m.header?.name || f,
            uuid: m.header?.uuid,
            version: m.header?.version || [1,0,0],
            folder: f,
            type
          });
        }
      }
    };
    await scan(PATHS.bp, 'bp');
    await scan(PATHS.rp, 'rp');
    res.json(list);
  });

  app.post("/api/mods/toggle", async (req, res) => {
    const { uuid, version, type, enable } = req.body;
    const levelName = (await fs.readFile(PATHS.props, "utf-8")).split("\n").find(l => l.startsWith("level-name="))?.split("=")[1]?.trim() || "Bedrock level";
    const worldDir = path.join(PATHS.worlds, levelName);
    if (!fs.existsSync(worldDir)) return res.status(404).json({ error: "World directory not found. Please start the server once." });

    const jsonFile = type === 'bp' ? "world_behavior_packs.json" : "world_resource_packs.json";
    const jsonPath = path.join(worldDir, jsonFile);
    
    let packs: any[] = [];
    if (fs.existsSync(jsonPath)) {
      packs = await fs.readJson(jsonPath);
    }

    if (enable) {
      if (!packs.find(p => p.pack_id === uuid)) {
        packs.push({ pack_id: uuid, version });
      }
    } else {
      packs = packs.filter(p => p.pack_id !== uuid);
    }

    await fs.writeJson(jsonPath, packs, { spaces: 2 });
    res.json({ success: true });
  });

  app.post("/api/mods/install", async (req, res) => {
    // Note: In this environment, we'd expect the user to have uploaded the file
    // For this demo, we'll logic how it would process a file path
    const { filePath } = req.body;
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: "File not found" });

    const zip = new AdmZip(filePath);
    const tempDir = path.join(ROOT_DIR, "temp_mod");
    await fs.ensureDir(tempDir);
    zip.extractAllTo(tempDir, true);

    const manifestPath = path.join(tempDir, "manifest.json");
    if (!fs.existsSync(manifestPath)) {
      await fs.remove(tempDir);
      return res.status(400).json({ error: "Invalid mod: manifest.json missing" });
    }

    const manifest = await fs.readJson(manifestPath);
    const type = manifest.modules?.[0]?.type;
    const destDir = (type === "data" || type === "javascript" || type === "script") ? PATHS.bp : PATHS.rp;
    const packName = manifest.header?.name || path.basename(filePath);
    const uuid = manifest.header?.uuid;

    await fs.move(tempDir, path.join(destDir, uuid || packName), { overwrite: true });
    res.json({ success: true, name: packName, type });
  });

  // 5. Player Lists
  app.get("/api/players/bans", async (req, res) => {
    if (!fs.existsSync(PATHS.bans)) return res.json([]);
    try {
      res.json(await fs.readJson(PATHS.bans));
    } catch (e) {
      res.json([]);
    }
  });

  app.post("/api/players/bans", async (req, res) => {
    await fs.writeJson(PATHS.bans, req.body);
    res.json({ success: true });
  });

  app.get("/api/players/whitelist", async (req, res) => {
    if (!fs.existsSync(PATHS.whitelist)) return res.json([]);
    try {
      res.json(await fs.readJson(PATHS.whitelist));
    } catch (e) {
      res.json([]);
    }
  });

  app.post("/api/players/whitelist", async (req, res) => {
    await fs.writeJson(PATHS.whitelist, req.body);
    res.json({ success: true });
  });

  app.post("/api/players/command", async (req, res) => {
    const { command } = req.body;
    if (!minecraftProcess || minecraftProcess.killed) {
      return res.status(400).json({ error: "Server is not running" });
    }
    minecraftProcess.stdin?.write(command + "\n");
    res.json({ success: true });
  });

  // 6. World Management
  app.get("/api/worlds", async (req, res) => {
    if (!fs.existsSync(PATHS.worlds)) return res.json([]);
    const dirs = await fs.readdir(PATHS.worlds);
    res.json(dirs);
  });

  app.post("/api/worlds/create", async (req, res) => {
    const { name, seed, type, hardcore } = req.body;
    // For Bedrock, we set this in server.properties
    // We update config and then the server creates it on start
    const currentProps = await fs.readFile(PATHS.props, "utf-8");
    let lines = currentProps.split("\n");
    
    const updates: Record<string, string> = {
      "level-name": name,
      "level-seed": seed || "",
      "difficulty": hardcore ? "hard" : "normal"
    };

    lines = lines.map(line => {
      const [key] = line.split("=");
      if (updates[key]) {
        const val = updates[key];
        delete updates[key];
        return `${key}=${val}`;
      }
      return line;
    });

    for (const [key, val] of Object.entries(updates)) {
      lines.push(`${key}=${val}`);
    }

    await fs.writeFile(PATHS.props, lines.join("\n"));
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
