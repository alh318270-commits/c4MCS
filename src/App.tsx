import React, { useState, useEffect } from 'react';
import { 
  Settings, 
  Box, 
  Users, 
  Gamepad2, 
  Play, 
  Square, 
  RefreshCcw, 
  Globe, 
  Shield, 
  Download,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Clock,
  Terminal
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Components ---

const StatusCard = ({ title, value, icon: Icon, color }: any) => (
  <div className="bg-[#161b22] border border-[#30363d] p-4 rounded-xl flex items-center gap-4">
    <div className={`p-3 rounded-lg ${color} bg-opacity-10`}>
      <Icon className={`w-6 h-6 ${color.replace('bg-', 'text-')}`} />
    </div>
    <div>
      <p className="text-[#8b949e] text-xs font-mono uppercase tracking-wider">{title}</p>
      <p className="text-xl font-bold text-white">{value}</p>
    </div>
  </div>
);

const Section = ({ title, children }: any) => (
  <div className="bg-[#0d1117] border border-[#30363d] rounded-xl overflow-hidden mb-6">
    <div className="bg-[#161b22] px-4 py-2 border-bottom border-[#30363d]">
      <h3 className="text-[#8b949e] text-[10px] font-bold uppercase tracking-[2px]">{title}</h3>
    </div>
    <div className="p-4">{children}</div>
  </div>
);

const TabButton = ({ active, children, onClick }: any) => (
  <button 
    onClick={onClick}
    className={`px-4 py-3 flex items-center gap-2 text-sm font-medium transition-all duration-200 border-b-2 ${
      active 
        ? 'text-[#39d353] border-[#39d353]' 
        : 'text-[#8b949e] border-transparent hover:text-white'
    }`}
  >
    {children}
  </button>
);

// --- Main App ---

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [serverStatus, setServerStatus] = useState({ running: false, uptime: 0, players: 0 });
  const [config, setConfig] = useState<any>({});
  const [versions, setVersions] = useState<string[]>([]);
  const [logs, setLogs] = useState<{ msg: string, type: 'ok' | 'err' | 'info' }[]>([]);
  const [showWorldModal, setShowWorldModal] = useState(false);
  const [newWorld, setNewWorld] = useState({ name: 'My New World', seed: '', type: 'infinite', hardcore: false });
  const [whitelist, setWhitelist] = useState<any[]>([]);
  const [bans, setBans] = useState<any[]>([]);
  const [mods, setMods] = useState<any[]>([]);

  // Simulation of log appending
  const addLog = (msg: string, type: 'ok' | 'err' | 'info' = 'info') => {
    setLogs(prev => [...prev.slice(-49), { msg, type }]);
  };

  const fetchData = async () => {
    try {
      const statusRes = await fetch('/api/status');
      setServerStatus(await statusRes.json());
      
      const configRes = await fetch('/api/config');
      setConfig(await configRes.json());
      
      const verRes = await fetch('/api/versions');
      setVersions(await verRes.json());

      const whiteRes = await fetch('/api/players/whitelist');
      setWhitelist(await whiteRes.json());

      const banRes = await fetch('/api/players/bans');
      setBans(await banRes.json());

      const modsRes = await fetch('/api/mods');
      setMods(await modsRes.json());
    } catch (e) {}
  };

  useEffect(() => {
    fetchData();
    const timer = setInterval(fetchData, 3000);
    return () => clearInterval(timer);
  }, []);

  const handleStart = async () => {
    addLog("إرسال أمر التشغيل...", 'info');
    const res = await fetch('/api/server/start', { method: 'POST' });
    const data = await res.json();
    if (data.success) addLog("تم تشغيل السيرفر بنجاح", 'ok');
    else addLog(`خطأ: ${data.error}`, 'err');
  };

  const handleStop = async () => {
    addLog("إرسال أمر الإيقاف...", 'info');
    await fetch('/api/server/stop', { method: 'POST' });
    addLog("تم إيقاف السيرفر", 'info');
  };

  const handleSaveConfig = async () => {
    await fetch('/api/config', { 
      method: 'POST', 
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config)
    });
    addLog("تم حفظ الإعدادات بنجاح", 'ok');
  };

  const createWorld = async () => {
    addLog(`جاري إنشاء العالم: ${newWorld.name}`, 'info');
    const res = await fetch('/api/worlds/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newWorld)
    });
    if (res.ok) {
      addLog("تم تجهيز العالم الجديد. سيبدأ عند تشغيل السيرفر.", 'ok');
      setShowWorldModal(false);
      fetchData();
    }
  };

  const updateWhitelist = async (newList: any[]) => {
    await fetch('/api/players/whitelist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newList)
    });
    setWhitelist(newList);
    addLog("تم تحديث القائمة البيضاء", 'info');
  };

  const toggleMod = async (uuid: string, version: any, type: string, enable: boolean) => {
    const res = await fetch('/api/mods/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid, version, type, enable })
    });
    if (res.ok) {
      addLog(`${enable ? 'تفعيل' : 'تعطيل'} المود بنجاح`, 'ok');
      fetchData();
    } else {
      addLog("فشل تجميد المود. تأكد من تشغيل السيرفر لمرة واحدة لإنشاء مجلد العالم.", 'err');
    }
  };

  const switchVersion = async (version: string) => {
    addLog(`جاري التبديل إلى الإصدار: ${version}...`, 'info');
    const res = await fetch('/api/versions/switch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version })
    });
    if (res.ok) {
      addLog(`تم تثبيت الإصدار ${version} بنجاح`, 'ok');
      fetchData();
    } else {
      const data = await res.json();
      addLog(`فشل التبديل: ${data.error}`, 'err');
    }
  };

  const formatUptime = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-[#010409] text-[#e6edf3] font-sans selection:bg-[#388bfd33]" dir="rtl">
      {/* Decorative Glows */}
      <div className="fixed top-0 left-1/4 w-96 h-96 bg-blue-500/5 blur-[120px] pointer-events-none" />
      <div className="fixed bottom-0 right-1/4 w-96 h-96 bg-green-500/5 blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="bg-[#0d1117] border-b border-[#30363d] px-6 py-4 sticky top-0 z-40 backdrop-blur-md bg-opacity-80">
        <div className="max-w-5xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-4">
            <div className="bg-gradient-to-br from-[#238636] to-[#2ea043] p-2.5 rounded-xl shadow-[0_0_15px_rgba(35,134,54,0.3)]">
              <Gamepad2 className="text-white" size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tighter text-white">c4MCS <span className="text-[#39d353]">PRO</span></h1>
              <p className="text-[10px] text-[#8b949e] font-mono uppercase tracking-[0.2em]">Titanium Server Engine</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className={`px-4 py-1.5 rounded-full border flex items-center gap-2 transition-all duration-500 ${
              serverStatus.running 
                ? 'bg-[#23863611] border-[#23863644] text-[#39d353]' 
                : 'bg-[#f8514911] border-[#f8514944] text-[#f85149]'
            }`}>
              <div className={`w-2 h-2 rounded-full animate-pulse ${serverStatus.running ? 'bg-[#39d353]' : 'bg-[#f85149]'}`} />
              <span className="text-xs font-bold uppercase tracking-wider">
                {serverStatus.running ? 'Online' : 'Offline'}
              </span>
            </div>
            <div className="hidden md:flex flex-col items-end">
              <span className="text-[10px] text-[#8b949e] font-mono">NODE API: CONNECTED</span>
              <span className="text-[10px] text-[#39d353] font-mono">LATENCY: 12ms</span>
            </div>
          </div>
        </div>
      </header>

      <div className="bg-[#0d1117] border-b border-[#30363d] sticky top-[73px] z-30 backdrop-blur-md bg-opacity-80">
        <div className="max-w-5xl mx-auto flex px-6 overflow-x-auto no-scrollbar">
          <TabButton active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')}>
            <Terminal size={18} /> Dashboard
          </TabButton>
          <TabButton active={activeTab === 'settings'} onClick={() => setActiveTab('settings')}>
            <Settings size={18} /> Properties
          </TabButton>
          <TabButton active={activeTab === 'worlds'} onClick={() => setActiveTab('worlds')}>
            <Globe size={18} /> World Engine
          </TabButton>
          <TabButton active={activeTab === 'mods'} onClick={() => setActiveTab('mods')}>
            <Box size={18} /> Addons & Mods
          </TabButton>
          <TabButton active={activeTab === 'players'} onClick={() => setActiveTab('players')}>
            <Users size={18} /> Command Center
          </TabButton>
        </div>
      </div>

      <main className="max-w-5xl mx-auto p-6">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
              key="dashboard"
            >
              {/* Performance Metrics */}
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-8">
                <StatusCard title="حالة المحرك" value={serverStatus.running ? 'RUNNING' : 'STOPPED'} icon={Play} color="bg-[#2ea043]" />
                <StatusCard title="وقت التشغيل" value={formatUptime(serverStatus.uptime)} icon={Clock} color="bg-[#d29922]" />
                <StatusCard title="اللاعبين (Live)" value={`${serverStatus.players} / ${config['max-players'] || 10}`} icon={Users} color="bg-[#1f6feb]" />
                <StatusCard title="الإصدار النشط" value={config['version'] || '1.21.31'} icon={Box} color="bg-[#8b949e]" />
              </div>

              {/* Main Controls Overlay */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                <button 
                  onClick={handleStart}
                  disabled={serverStatus.running}
                  className={`md:col-span-2 group relative overflow-hidden py-6 rounded-2xl font-black text-lg flex items-center justify-center gap-4 transition-all ${
                    serverStatus.running 
                      ? 'bg-[#23863622] text-[#8b949e] cursor-not-allowed border border-[#30363d]' 
                      : 'bg-[#238636] hover:bg-[#2ea043] text-white shadow-[0_10px_20px_rgba(35,134,54,0.2)] hover:shadow-[0_15px_30px_rgba(35,134,54,0.4)]'
                  }`}
                >
                  <Play fill="currentColor" size={24} className={serverStatus.running ? 'opacity-20' : 'animate-pulse'} />
                  START ENGINE
                </button>
                <button 
                  onClick={handleStop}
                  disabled={!serverStatus.running}
                  className={`py-6 rounded-2xl font-black text-lg flex items-center justify-center gap-4 transition-all ${
                    !serverStatus.running 
                      ? 'bg-[#3a121222] text-[#8b949e] cursor-not-allowed border border-[#30363d]' 
                      : 'bg-[#3a1212] border border-[#f85149] text-[#f85149] hover:bg-[#f85149] hover:text-white shadow-[0_10px_20px_rgba(248,81,73,0.1)]'
                  }`}
                >
                  <Square fill="currentColor" size={20} />
                  SHUTDOWN
                </button>
                <button 
                  className="bg-[#161b22] border border-[#30363d] rounded-2xl hover:bg-[#21262d] transition-all flex items-center justify-center group"
                  onClick={fetchData}
                >
                  <RefreshCcw className="text-[#8b949e] group-hover:text-white group-hover:rotate-180 transition-all duration-500" />
                </button>
              </div>

              {/* Console Log */}
              <Section title="مركز التحكم والعمليات (System Terminal)">
                <div className="bg-[#0d1117] border border-[#30363d] rounded-xl p-0 overflow-hidden shadow-2xl">
                  <div className="bg-[#161b22] px-4 py-1.5 flex items-center justify-between border-b border-[#30363d]">
                    <div className="flex gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-[#f85149]" />
                      <div className="w-2.5 h-2.5 rounded-full bg-[#d29922]" />
                      <div className="w-2.5 h-2.5 rounded-full bg-[#238636]" />
                    </div>
                    <span className="text-[9px] font-mono text-[#484f58] tracking-widest uppercase">root@bedrock-server ~</span>
                  </div>
                  <div className="p-4 h-[350px] overflow-y-auto font-mono text-[13px] leading-relaxed bg-[#010409]">
                    {logs.length === 0 && <p className="text-[#484f58] italic animate-pulse">Initializing neural interface...</p>}
                    {logs.map((log, i) => (
                      <div key={i} className="mb-1 flex gap-3 group">
                        <span className="text-[#484f58] select-none text-[11px] mt-0.5">{new Date().toLocaleTimeString()}</span>
                        <span className={`flex-1 ${
                          log.type === 'ok' ? 'text-[#39d353]' : 
                          log.type === 'err' ? 'text-[#f85149] font-bold' : 
                          'text-[#79c0ff]'
                        }`}>
                          <span className="opacity-50 mr-2">➜</span>
                          {log.msg}
                        </span>
                      </div>
                    ))}
                    <div id="logs-end" />
                  </div>
                  <div className="p-3 bg-[#0d1117] border-t border-[#30363d] flex gap-3 items-center group">
                    <Terminal size={16} className="text-[#388bfd]" />
                    <input 
                      className="flex-1 bg-transparent border-none p-0 font-mono text-sm focus:ring-0 outline-none placeholder-[#30363d] text-[#e6edf3]"
                      placeholder="Type a command (e.g. say hello)..."
                      onKeyDown={async (e) => {
                        if (e.key === 'Enter') {
                          const cmd = (e.target as HTMLInputElement).value;
                          (e.target as HTMLInputElement).value = '';
                          addLog(`EXEC: ${cmd}`, 'info');
                          await fetch('/api/players/command', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ command: cmd })
                          });
                        }
                      }}
                    />
                    <div className="text-[10px] text-[#484f58] font-mono px-1.5 py-0.5 border border-[#30363d] rounded">ENTER</div>
                  </div>
                </div>
              </Section>
            </motion.div>
          )}

          {activeTab === 'settings' && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              key="settings"
            >
              <Section title="الإعدادات الأساسية (Properties Master)">
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1">
                      <label className="text-xs font-bold text-[#8b949e]">اسم السيرفر</label>
                      <input 
                        className="bg-[#010409] border border-[#30363d] rounded p-2 focus:border-[#39d353] outline-none" 
                        value={config['server-name'] || ''} 
                        onChange={e => setConfig({...config, 'server-name': e.target.value})}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-xs font-bold text-[#8b949e]">وضع اللعبة</label>
                      <select 
                        className="bg-[#010409] border border-[#30363d] rounded p-2 outline-none"
                        value={config['gamemode'] || 'survival'}
                        onChange={e => setConfig({...config, 'gamemode': e.target.value})}
                      >
                        <option value="survival">Survival</option>
                        <option value="creative">Creative</option>
                        <option value="adventure">Adventure</option>
                      </select>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-4">
                     <div className="flex flex-col gap-1">
                        <label className="text-xs font-bold text-[#8b949e]">الصعوبة</label>
                        <select 
                          className="bg-[#010409] border border-[#30363d] rounded p-2 outline-none"
                          value={config['difficulty'] || 'easy'}
                          onChange={e => setConfig({...config, 'difficulty': e.target.value})}
                        >
                          <option value="peaceful">Peaceful</option>
                          <option value="easy">Easy</option>
                          <option value="normal">Normal</option>
                          <option value="hard">Hard</option>
                        </select>
                     </div>
                     <div className="flex flex-col gap-1">
                        <label className="text-xs font-bold text-[#8b949e]">أقصى عدد لاعبين</label>
                        <input 
                          type="number"
                          className="bg-[#010409] border border-[#30363d] rounded p-2 outline-none"
                          value={config['max-players'] || 10}
                          onChange={e => setConfig({...config, 'max-players': e.target.value})}
                        />
                     </div>
                     <div className="flex flex-col gap-1">
                        <label className="text-xs font-bold text-[#8b949e]">مسافة الرؤية</label>
                        <input 
                          type="number"
                          className="bg-[#010409] border border-[#30363d] rounded p-2 outline-none"
                          value={config['view-distance'] || 32}
                          onChange={e => setConfig({...config, 'view-distance': e.target.value})}
                        />
                     </div>
                  </div>

                  <div className="flex items-center gap-4 py-2 border-t border-[#30363d] mt-4">
                    <button 
                      onClick={handleSaveConfig}
                      className="bg-[#238636] hover:bg-[#2ea043] text-white px-6 py-2 rounded font-bold transition-all"
                    >
                      حفظ الإعدادات
                    </button>
                    <p className="text-xs text-[#8b949e]">ملاحظة: بعض الإعدادات تتطلب إعادة تشغيل السيرفر لتفعيلها.</p>
                  </div>
                </div>
              </Section>

              <Section title="نظام الإصدارات المتقدم (Version Switcher)">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {versions.sort().reverse().map(v => (
                    <div key={v} className={`bg-[#161b22] border p-4 rounded-xl flex justify-between items-center transition-all ${
                      config['version'] === v ? 'border-[#39d353] shadow-[0_0_15px_rgba(57,211,83,0.1)]' : 'border-[#30363d] hover:border-[#484f58]'
                    }`}>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-[#0d1117] rounded-lg flex items-center justify-center border border-[#30363d]">
                          <Box className={v === '1.21.31.1' ? 'text-[#39d353]' : 'text-[#8b949e]'} size={20} />
                        </div>
                        <div>
                          <p className="font-bold flex items-center gap-2">
                            MCPE {v}
                            {v === '1.21.31.1' && <span className="bg-[#23863622] text-[#39d353] text-[8px] px-1.5 py-0.5 rounded border border-[#39d35322]">HOT</span>}
                          </p>
                          <p className="text-[10px] text-[#8b949e] font-mono">DEDICATED SERVER BINARY</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => switchVersion(v)}
                        className={`text-xs px-4 py-2 rounded-lg transition-all border font-bold ${
                          config['version'] === v 
                            ? 'bg-[#238636] border-[#39d353] text-white cursor-default' 
                            : 'bg-[#21262d] border-[#30363d] hover:bg-[#30363d] text-[#8b949e] hover:text-white'
                        }`}
                      >
                        {config['version'] === v ? 'نشط حالياً' : 'تثبيت الآن'}
                      </button>
                    </div>
                  ))}
                  {versions.length === 0 && (
                    <div className="col-span-2 py-12 text-center bg-[#0d1117] border border-dashed border-[#30363d] rounded-2xl">
                      <Download className="mx-auto mb-3 text-[#484f58]" size={32} />
                      <p className="text-sm text-[#8b949e]">لم يتم العثور على ملفات في مجلد /versions/</p>
                      <p className="text-xs text-[#484f58] mt-1">قم برفع ملفات السيرفر لتظهر هنا</p>
                    </div>
                  )}
                </div>
              </Section>
            </motion.div>
          )}

          {activeTab === 'worlds' && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              key="worlds"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Section title="إدارة العوالم (World Engine)">
                  <div className="space-y-4">
                    <button 
                      onClick={() => setShowWorldModal(true)}
                      className="w-full bg-[#1f6feb] hover:bg-[#388bfd] text-white py-3 rounded-lg font-bold flex items-center justify-center gap-2"
                    >
                      <Globe size={18} /> إنشاء عالم جديد
                    </button>
                    <div className="border border-[#30363d] rounded-lg p-3 bg-[#161b22] flex justify-between items-center">
                      <div>
                        <p className="text-xs text-[#8b949e]">العالم الحالي</p>
                        <p className="font-bold">{config['level-name'] || 'Bedrock level'}</p>
                      </div>
                      <div className="flex gap-2">
                        <button className="p-2 hover:bg-[#30363d] rounded"><RefreshCcw size={14} /></button>
                        <button className="p-2 text-red-500 hover:bg-red-500/10 rounded"><Trash2 size={14} /></button>
                      </div>
                    </div>
                  </div>
                </Section>
                <Section title="النسخ الاحتياطي (Backups)">
                  <p className="text-sm text-[#8b949e] mb-4">يتم أخذ نسخة احتياطية تلقائية عند كل إيقاف آمن للسيرفر.</p>
                  <button className="w-full bg-[#161b22] border border-[#30363d] py-3 rounded-lg text-sm hover:bg-[#21262d] transition-all">
                    عرض سجل النسخ الاحتياطية
                  </button>
                </Section>
              </div>

              {showWorldModal && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-6 z-50">
                  <div className="bg-[#0d1117] border border-[#30363d] rounded-2xl w-full max-w-md p-6">
                    <h2 className="text-xl font-bold mb-6 flex items-center gap-2"><Globe className="text-[#1f6feb]" /> إنشاء عالم متقدم</h2>
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#8b949e]">اسم العالم</label>
                        <input className="w-full bg-[#010409] border border-[#30363d] rounded p-2" value={newWorld.name} onChange={e => setNewWorld({...newWorld, name: e.target.value})} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#8b949e]">البذرة (Seed) - اختياري</label>
                        <input className="w-full bg-[#010409] border border-[#30363d] rounded p-2 font-mono text-sm" placeholder="مثلاً: 123456789" value={newWorld.seed} onChange={e => setNewWorld({...newWorld, seed: e.target.value})} />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-[#8b949e]">نوع العالم</label>
                          <select className="w-full bg-[#010409] border border-[#30363d] rounded p-2" value={newWorld.type} onChange={e => setNewWorld({...newWorld, type: e.target.value})}>
                            <option value="infinite">Infinite (لانهائي)</option>
                            <option value="flat">Flat (مسطح)</option>
                            <option value="old">Old (كلاسيك)</option>
                          </select>
                        </div>
                        <div className="flex items-center justify-between mt-6">
                          <span className="text-xs font-bold text-[#8b949e]">Hardcore Mode</span>
                          <ToggleSetting checked={newWorld.hardcore} onChange={() => setNewWorld({...newWorld, hardcore: !newWorld.hardcore})} />
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-3 mt-8">
                      <button onClick={createWorld} className="flex-1 bg-[#238636] text-white py-2 rounded-lg font-bold">تأكيد الإنشاء</button>
                      <button onClick={() => setShowWorldModal(false)} className="flex-1 bg-[#161b22] border border-[#30363d] py-2 rounded-lg">إلغاء</button>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'mods' && (
             <motion.div 
               initial={{ opacity: 0, scale: 0.95 }}
               animate={{ opacity: 1, scale: 1 }}
               key="mods"
             >
               <div className="flex gap-4 mb-6">
                 <button className="flex-1 bg-[#161b22] border border-[#30363d] border-dashed rounded-xl p-8 flex flex-col items-center justify-center gap-3 hover:border-[#39d353] transition-all group">
                   <Download className="text-[#8b949e] group-hover:text-[#39d353] transition-colors" size={32} />
                   <p className="font-bold opacity-70 group-hover:opacity-100">إضافة مود جديد (.mcpack)</p>
                   <p className="text-xs text-[#8b949e]">اسحب وافلت الملف هنا</p>
                 </button>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Section title="حزم السلوك (Behavior Packs)">
                    <div className="space-y-2">
                       {mods.filter(m => m.type === 'bp').map(m => (
                         <ModItem 
                            key={m.uuid} 
                            name={m.name} 
                            version={m.version.join('.')} 
                            type="bp"
                            uuid={m.uuid}
                            onToggle={(enable: boolean) => toggleMod(m.uuid, m.version, 'bp', enable)}
                         />
                       ))}
                       {mods.filter(m => m.type === 'bp').length === 0 && <p className="text-xs text-[#484f58] text-center">لا توجد حزم سلوك</p>}
                    </div>
                  </Section>
                  <Section title="حزم الموارد (Resource Packs)">
                    <div className="space-y-2">
                       {mods.filter(m => m.type === 'rp').map(m => (
                         <ModItem 
                            key={m.uuid} 
                            name={m.name} 
                            version={m.version.join('.')} 
                            type="rp"
                            uuid={m.uuid}
                            onToggle={(enable: boolean) => toggleMod(m.uuid, m.version, 'rp', enable)}
                         />
                       ))}
                       {mods.filter(m => m.type === 'rp').length === 0 && <p className="text-xs text-[#484f58] text-center">لا توجد حزم موارد</p>}
                    </div>
                  </Section>
               </div>
             </motion.div>
          )}

          {activeTab === 'players' && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              key="players"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-2">
                  <Section title="إدارة اللاعبين والعقوبات">
                    <div className="space-y-4">
                       <h4 className="text-xs font-bold text-[#8b949e] uppercase tracking-wider mb-2">اللاعبين المحظورين (Banned Players)</h4>
                       {bans.length === 0 && <p className="text-xs text-[#484f58]">لا يوجد لاعبين محظورين حالياً.</p>}
                       {bans.map((player: any) => (
                         <div key={player.name} className="bg-[#161b22] border border-[#30363d] p-3 rounded-lg flex justify-between items-center">
                           <div className="flex items-center gap-3">
                             <div className="w-8 h-8 bg-red-500/20 text-red-500 rounded-full flex items-center justify-center">
                               <Shield size={16} />
                             </div>
                             <div>
                               <p className="text-sm font-bold">{player.name}</p>
                               <p className="text-[10px] text-[#8b949e]">{player.reason || 'بدون سبب'}</p>
                             </div>
                           </div>
                           <button className="text-xs text-[#388bfd] hover:underline">إلغاء الحظر</button>
                         </div>
                       ))}
                    </div>
                  </Section>
                </div>
                <div className="flex flex-col gap-6">
                  <Section title="القائمة البيضاء (Whitelist)">
                    <div className="flex gap-2 mb-4">
                       <input 
                        id="whitelist-add-input"
                        className="bg-[#010409] border border-[#30363d] rounded p-2 text-sm w-full" 
                        placeholder="اسم اللاعب لإضافته..." 
                       />
                       <button 
                        onClick={() => {
                          const input = document.getElementById('whitelist-add-input') as HTMLInputElement;
                          if (input.value) {
                            const newList = [...whitelist, { name: input.value, ignores_player_limit: false }];
                            updateWhitelist(newList);
                            input.value = '';
                          }
                        }}
                        className="bg-[#238636] p-2 rounded"
                       >
                        <Play size={14} className="rotate-90" fill="currentColor" />
                       </button>
                    </div>
                    <div className="space-y-2 max-h-[200px] overflow-y-auto">
                      {whitelist.map((player: any) => (
                        <div key={player.name} className="flex justify-between items-center p-2 bg-[#161b22] rounded border border-[#30363d]">
                          <span className="text-sm font-medium">{player.name}</span> 
                          <button 
                            onClick={() => updateWhitelist(whitelist.filter(p => p.name !== player.name))}
                            className="text-[#f85149] hover:bg-[#f851491a] p-1 rounded"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                      {whitelist.length === 0 && <p className="text-xs text-[#484f58] text-center">القائمة البيضاء فارغة</p>}
                    </div>
                  </Section>
                  <Section title="إعدادات الحماية">
                     <div className="space-y-4">
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-white">تفعيل القائمة البيضاء</span>
                          <ToggleSetting 
                            checked={config['allow-list'] === 'true'} 
                            onChange={() => setConfig({...config, 'allow-list': config['allow-list'] === 'true' ? 'false' : 'true'})}
                          />
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-white">منع الأسماء الغير لائقة</span>
                          <ToggleSetting checked={true} onChange={() => {}} />
                        </div>
                        <button 
                          onClick={handleSaveConfig}
                          className="w-full text-[10px] bg-[#21262d] py-1 rounded text-[#8b949e] border border-[#30363d]"
                        >
                          حفظ التغييرات
                        </button>
                     </div>
                  </Section>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer Info */}
      <footer className="max-w-4xl mx-auto px-6 py-8 border-t border-[#30363d] flex justify-between items-center text-[#8b949e] text-xs font-mono">
        <p>© 2026 Bedrock Server Master - Powered by AI</p>
        <div className="flex gap-4">
          <span className="flex items-center gap-1"><AlertCircle size={12} /> RAM: 1.2GB</span>
          <span className="flex items-center gap-1"><Terminal size={12} /> Console: Active</span>
        </div>
      </footer>
    </div>
  );
}

// --- Internal View Components ---

const ModItem = ({ name, version, onToggle }: any) => {
  const [isActive, setIsActive] = useState(false);
  return (
    <div className="bg-[#161b22] border border-[#30363d] p-3 rounded-lg flex justify-between items-center group">
      <div className="flex items-center gap-3">
        <div className={`w-8 h-8 rounded bg-gradient-to-br transition-all ${isActive ? 'from-[#238636] to-[#39d353]' : 'from-[#30363d] to-[#484f58]'}`} />
        <div>
          <p className="text-sm font-bold text-white">{name}</p>
          <p className="text-[10px] text-[#8b949e]">v{version}</p>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <ToggleSetting checked={isActive} onChange={() => {
          setIsActive(!isActive);
          onToggle(!isActive);
        }} />
        <button className="text-[#f85149] hover:bg-[#f851491a] p-1.5 rounded opacity-0 group-hover:opacity-100 transition-opacity">
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
};

const PlayerRow = ({ name, xuid, rank, isOp }: any) => (
  <div className="bg-[#161b22] border border-[#30363d] p-4 rounded-xl flex justify-between items-center">
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 bg-[#30363d] rounded-full overflow-hidden flex items-center justify-center">
        <Users size={20} className="text-[#8b949e]" />
      </div>
      <div>
        <div className="flex items-center gap-2">
          <p className="font-bold text-white">{name}</p>
          {isOp && <span className="bg-[#d2992222] text-[#d29922] text-[8px] font-bold px-1 rounded border border-[#d2992233]">ADMIN</span>}
        </div>
        <p className="text-[10px] text-[#8b949e] font-mono">XUID: {xuid}</p>
      </div>
    </div>
    <div className="flex gap-2">
      <select className="bg-[#010409] border border-[#30363d] text-[10px] p-1 rounded outline-none" defaultValue={rank.toLowerCase()}>
        <option value="owner">Owner</option>
        <option value="member">Member</option>
        <option value="visitor">Visitor</option>
      </select>
      <button className="bg-[#3a1212] text-[#f85149] text-[10px] px-3 py-1 rounded border border-[#f8514933] hover:bg-[#f85149] hover:text-white transition-all">طرد</button>
    </div>
  </div>
);

const ToggleSetting = ({ label, checked, onChange }: any) => (
  <div className="flex justify-between items-center gap-4">
    {label && <span className="text-xs text-white">{label}</span>}
    <div 
      onClick={onChange}
      className={`w-8 h-4 rounded-full relative transition-colors cursor-pointer ${checked ? 'bg-[#238636]' : 'bg-[#30363d]'}`}
    >
      <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-all ${checked ? 'left-4.5' : 'left-0.5'}`} />
    </div>
  </div>
);
