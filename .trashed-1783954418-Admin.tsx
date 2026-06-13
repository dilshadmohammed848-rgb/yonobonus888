import React, { useState, useEffect } from 'react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { LayoutDashboard, PlusCircle, Settings, LogOut, Link as LinkIcon, Save, Edit, Trash2, Image as ImageIcon, X, Database, BarChart3, ExternalLink, Flame, Trophy, Coins, Star, Upload, Copy, Check, FileText, Crown, Download, AlertTriangle, AlertCircle, MessageSquare } from 'lucide-react';
import { getGames, saveGames, deleteGame, Game, logoutAdmin, initialGames, getAnalyticsEvents, AnalyticsEvent, AppSettings, getSettings, saveSettings, getReports, updateReportStatus, LinkReport } from '../lib/store';
import { useNavigate } from 'react-router-dom';

import { auth } from '../lib/firebase';
import { ImageUploader } from '../components/ImageUploader';

export function Admin() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [games, setGames] = useState<Game[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const [reports, setReports] = useState<LinkReport[]>([]);

  const [selectedBannerBase64, setSelectedBannerBase64] = useState('');
  const [newBannerClickUrl, setNewBannerClickUrl] = useState('');

  const [uploadedImages, setUploadedImages] = useState<string[]>(() => {
    const saved = localStorage.getItem('adminUploadedImages');
    return saved ? JSON.parse(saved) : [];
  });
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((user) => {
      if (user && user.email !== 'dilshadmohammed887@gmail.com') {
         auth.signOut();
         logoutAdmin();
         navigate('/');
      }
    });
    return () => unsub();
  }, [navigate]);

  // Selected game for editing
  const [editingGame, setEditingGame] = useState<Game | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);

  const [migrationStatus, setMigrationStatus] = useState<{ message: string, type: 'success' | 'error' | '' }>({ message: '', type: '' });

  const fetchGames = async () => {
    setLoading(true);
    const data = await getGames();
    setGames(data);
    const events = await getAnalyticsEvents();
    setAnalytics(events);
    const config = await getSettings();
    setSettings(config);
    try {
      const rpts = await getReports();
      setReports(rpts || []);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };


  useEffect(() => {
    fetchGames();
  }, []);

  const handleLogout = () => {
    logoutAdmin();
    navigate('/');
  };

  const handleLinkUpdate = async (id: number, link: string) => {
    const updatedGame = games.find(g => g.id === id);
    if (!updatedGame) return;
    
    const updated = { ...updatedGame, link };
    setGames(games.map(g => g.id === id ? updated : g));
    await saveGames([updated]);
  };

  const handleDelete = async (id: number) => {
    setGames(games.filter(g => g.id !== id));
    await deleteGame(id);
  };

  const handleMarkFixed = async (reportId: string) => {
    if (!reportId) return;
    try {
      await updateReportStatus(reportId, 'resolved');
      setReports(reports.map(r => r.id === reportId ? { ...r, status: 'resolved' } : r));
    } catch (e) {
      console.error("Error marking report as fixed:", e);
    }
  };

  const saveEditedGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingGame) {
      if (isAddingNew) {
        // Find max id
        const nextId = games.length > 0 ? Math.max(...games.map(g => g.id)) + 1 : 1;
        const newGame = { ...editingGame, id: nextId, clicks: 0 };
        setGames([newGame, ...games]); // Add to top
        await saveGames([newGame]);
      } else {
        setGames(games.map(g => g.id === editingGame.id ? editingGame : g));
        await saveGames([editingGame]);
      }
      setEditingGame(null);
      setIsAddingNew(false);
    }
  };

  const handleMigrateData = async () => {
    setLoading(true);
    setMigrationStatus({ message: 'Migrating data...', type: '' });
    try {
      const localGames = localStorage.getItem('games');
      const gamesToUpload = localGames ? JSON.parse(localGames) : initialGames;
      await saveGames(gamesToUpload);
      await fetchGames();
      setMigrationStatus({ message: 'Migration complete! You are now using Firebase.', type: 'success' });
    } catch (error: any) {
      setMigrationStatus({ message: 'Migration failed: ' + error.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const totalClicks = games.reduce((acc, g) => acc + g.clicks, 0);
  const totalDownloadClicks = games.reduce((acc, g) => acc + (g.downloadClicks || 0), 0);
  const missingLinks = games.filter(g => !g.link).length;

  const getAnalyticsStats = () => {
    const now = Date.now();
    const dayAgo = now - 24 * 60 * 60 * 1000;
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const monthAgo = now - 30 * 24 * 60 * 60 * 1000;

    const dailyClicks = analytics.filter(e => e.timestamp >= dayAgo).length;
    const weeklyClicks = analytics.filter(e => e.timestamp >= weekAgo).length;
    const monthlyClicks = analytics.filter(e => e.timestamp >= monthAgo).length;

    const topClicked = [...games].sort((a, b) => b.clicks - a.clicks).slice(0, 10);
    const topDownloaded = [...games].sort((a, b) => (b.downloadClicks || 0) - (a.downloadClicks || 0)).slice(0, 10);

    // Referral platforms tracking
    const websiteViews = analytics.filter(e => e.type === 'website_view').length;
    
    // Website referrals
    const refCopy = analytics.filter(e => e.type === 'referral' && e.platform === 'copy').length;
    const refWhatsApp = analytics.filter(e => e.type === 'referral' && e.platform === 'whatsapp').length;
    const refTelegram = analytics.filter(e => e.type === 'referral' && e.platform === 'telegram').length;
    const refFacebook = analytics.filter(e => e.type === 'referral' && e.platform === 'facebook').length;
    
    // App referrals
    const appCopy = analytics.filter(e => e.type === 'referral' && e.platform === 'copy_app').length;
    const appWhatsApp = analytics.filter(e => e.type === 'referral' && e.platform === 'whatsapp_app').length;
    const appTelegram = analytics.filter(e => e.type === 'referral' && e.platform === 'telegram_app').length;
    
    const appDetailCopy = analytics.filter(e => e.type === 'referral' && e.platform === 'copy_app_detail').length;
    const appDetailWhatsApp = analytics.filter(e => e.type === 'referral' && e.platform === 'whatsapp_app_detail').length;
    const appDetailTelegram = analytics.filter(e => e.type === 'referral' && e.platform === 'telegram_app_detail').length;

    const totalReferrals = refCopy + refWhatsApp + refTelegram + refFacebook + appCopy + appWhatsApp + appTelegram + appDetailCopy + appDetailWhatsApp + appDetailTelegram;

    const totalVisitors = analytics.filter(e => e.type === 'website_view').length;
    const uniqueVisitors = analytics.filter(e => e.type === 'visitor_unique').length;
    const detailClicks = analytics.filter(e => e.type === 'view').length;
    const downloadClicksCount = analytics.filter(e => e.type === 'download').length;
    const bannerClicks = analytics.filter(e => e.type === 'banner_click').length;
    const shareClicks = analytics.filter(e => e.type === 'referral').length;

    return { 
      dailyClicks, 
      weeklyClicks, 
      monthlyClicks, 
      topClicked, 
      topDownloaded,
      websiteViews,
      totalReferrals,
      refCopy,
      refWhatsApp,
      refTelegram,
      refFacebook,
      appCopy,
      appWhatsApp,
      appTelegram,
      appDetailCopy,
      appDetailWhatsApp,
      appDetailTelegram,
      totalVisitors,
      uniqueVisitors,
      detailClicks,
      downloadClicksCount,
      bannerClicks,
      shareClicks
    };
  };

  const stats = getAnalyticsStats();

  return (
    <div className="min-h-screen bg-[#05130b] text-green-50 font-sans flex flex-col">
      <Navbar />

      <main className="flex-1 flex flex-col md:flex-row pt-20">
        {/* Sidebar */}
        <aside className="w-full md:w-64 bg-[#071c10] border-r border-green-900/50 flex flex-col pt-6 pb-6">
          <div className="px-6 mb-8">
            <p className="text-xs font-bold text-green-100/40 uppercase tracking-widest mb-4">Management</p>
            <nav className="space-y-2">
              <button 
                onClick={() => window.open('/', '_blank')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl font-medium transition-colors bg-[#0a2717] text-green-50 border border-green-800 hover:border-amber-500/50 hover:text-amber-400 mb-4"
              >
                <div className="flex items-center gap-3">
                  <ExternalLink size={18} /> Go To Website
                </div>
              </button>
              <button 
                onClick={() => { setActiveTab('dashboard'); setEditingGame(null); setIsAddingNew(false); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-colors ${
                  activeTab === 'dashboard' 
                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                    : 'text-green-100/70 hover:text-green-50 hover:bg-[#0a2717]'
                }`}
              >
                <LayoutDashboard size={18} /> Dashboard
              </button>
              <button 
                onClick={() => { setActiveTab('analytics'); setEditingGame(null); setIsAddingNew(false); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-colors ${
                  activeTab === 'analytics' 
                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                    : 'text-green-100/70 hover:text-green-50 hover:bg-[#0a2717]'
                }`}
              >
                <BarChart3 size={18} /> Analytics
              </button>
              <button 
                onClick={() => { setActiveTab('links'); setEditingGame(null); setIsAddingNew(false); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-colors ${
                  activeTab === 'links' 
                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                    : 'text-green-100/70 hover:text-green-50 hover:bg-[#0a2717]'
                }`}
              >
                <LinkIcon size={18} /> Edit Apps
              </button>
              <button 
                onClick={() => { setActiveTab('reports'); setEditingGame(null); setIsAddingNew(false); }}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl font-medium transition-colors ${
                  activeTab === 'reports' 
                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                    : 'text-green-100/70 hover:text-green-50 hover:bg-[#0a2717]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <AlertTriangle size={18} /> Link Reports
                </div>
                {reports.filter(r => r.status === 'unresolved').length > 0 && (
                  <span className="bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full animate-pulse">
                    {reports.filter(r => r.status === 'unresolved').length}
                  </span>
                )}
              </button>
              <button 
                onClick={() => { setActiveTab('images'); setEditingGame(null); setIsAddingNew(false); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-colors ${
                  activeTab === 'images' 
                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                    : 'text-green-100/70 hover:text-green-50 hover:bg-[#0a2717]'
                }`}
              >
                <Upload size={18} /> Upload Images
              </button>
              <button 
                onClick={() => { setActiveTab('setup'); setEditingGame(null); setIsAddingNew(false); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-colors ${
                  activeTab === 'setup' 
                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                    : 'text-green-100/70 hover:text-green-50 hover:bg-[#0a2717]'
                }`}
              >
                <Database size={18} /> Firebase Setup
              </button>
              <button 
                onClick={() => { setActiveTab('settings'); setEditingGame(null); setIsAddingNew(false); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-colors ${
                  activeTab === 'settings' 
                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                    : 'text-green-100/70 hover:text-green-50 hover:bg-[#0a2717]'
                }`}
              >
                <Settings size={18} /> AdSense & Banners
              </button>
            </nav>
          </div>

          <div className="mt-auto px-6">
            <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-3 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-xl font-medium transition-colors">
              <LogOut size={18} /> Logout
            </button>
          </div>
        </aside>

        {/* Content */}
        <div className="flex-1 p-6 md:p-10 overflow-auto">
          {activeTab === 'dashboard' ? (
            <>
              <header className="mb-10">
                <h1 className="text-3xl font-bold tracking-tight text-white mb-2">Admin Dashboard</h1>
                <p className="text-green-100/60">Manage your casino directory listings, categories, and featured bonuses.</p>
              </header>

              {/* Stats Cards Dashboard */}
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 mb-10">
                <div className="bg-[#071c10] border border-green-800 p-5 rounded-2xl shadow-lg">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[10px] font-bold text-green-100/50 uppercase tracking-wider">Total Visitors</h3>
                    <BarChart3 className="text-green-400" size={16} />
                  </div>
                  <p className="text-2xl font-extrabold text-white">{stats.totalVisitors}</p>
                  <p className="text-[10px] text-green-100/40 mt-1">Total page views</p>
                </div>
                <div className="bg-[#071c10] border border-green-800 p-5 rounded-2xl shadow-lg">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[10px] font-bold text-green-100/50 uppercase tracking-wider">Unique Visitors</h3>
                    <BarChart3 className="text-green-400" size={16} />
                  </div>
                  <p className="text-2xl font-extrabold text-[#22c55e]">{stats.uniqueVisitors}</p>
                  <p className="text-[10px] text-green-100/40 mt-1">24 Hr unique limit</p>
                </div>
                <div className="bg-[#071c10] border border-green-800 p-5 rounded-2xl shadow-lg">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[10px] font-bold text-green-100/50 uppercase tracking-wider">Detail Clicks</h3>
                    <Flame className="text-amber-500" size={16} />
                  </div>
                  <p className="text-2xl font-extrabold text-white">{stats.detailClicks}</p>
                  <p className="text-[10px] text-green-100/40 mt-1">Total popup views</p>
                </div>
                <div className="bg-[#071c10] border border-green-800 p-5 rounded-2xl shadow-lg">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[10px] font-bold text-green-100/50 uppercase tracking-wider">Download Clicks</h3>
                    <Download className="text-amber-400" size={16} />
                  </div>
                  <p className="text-2xl font-extrabold text-amber-400">{stats.downloadClicksCount}</p>
                  <p className="text-[10px] text-green-100/40 mt-1">Download buttons</p>
                </div>
                <div className="bg-[#071c10] border border-green-800 p-5 rounded-2xl shadow-lg">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[10px] font-bold text-green-100/50 uppercase tracking-wider">Banner Clicks</h3>
                    <ImageIcon className="text-amber-500" size={16} />
                  </div>
                  <p className="text-2xl font-extrabold text-white">{stats.bannerClicks}</p>
                  <p className="text-[10px] text-green-100/40 mt-1">Slideshow banner</p>
                </div>
                <div className="bg-[#071c10] border border-green-800 p-5 rounded-2xl shadow-lg">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[10px] font-bold text-green-100/50 uppercase tracking-wider">Share Clicks</h3>
                    <Crown className="text-amber-500" size={16} />
                  </div>
                  <p className="text-2xl font-extrabold text-amber-500">{stats.shareClicks}</p>
                  <p className="text-[10px] text-green-100/40 mt-1">Direct refer shares</p>
                </div>
              </div>

              {/* Clicks Per App Grid */}
              <div className="bg-[#071c10] border border-green-800 rounded-2xl p-6 mb-10 shadow-lg">
                <h2 className="text-lg font-bold text-white mb-4">Clicks Per App</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[300px] overflow-y-auto pr-2">
                  {[...games].sort((a,b) => b.clicks - a.clicks).map(g => (
                    <div key={g.id} className="bg-[#05130b] border border-green-900/60 p-4 rounded-xl flex items-center justify-between hover:border-amber-500/30 transition-all">
                      <div className="flex items-center gap-3 overflow-hidden">
                        {g.logoUrl ? (
                          <img src={g.logoUrl} className="w-10 h-10 rounded border border-green-800 object-cover shrink-0" alt="" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="w-10 h-10 rounded bg-[#071c10] border border-green-800 flex items-center justify-center shrink-0">
                            <ImageIcon size={16} className="text-green-100/30" />
                          </div>
                        )}
                        <div className="truncate">
                          <p className="font-bold text-sm text-white truncate">{g.title}</p>
                          <p className="text-xs text-green-100/40">{g.category}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <p className="font-extrabold text-amber-400 text-sm">{g.clicks + (g.downloadClicks || 0)}</p>
                        <p className="text-[10px] text-green-100/30">Tot Clicks</p>
                      </div>
                    </div>
                  ))}
                  {games.length === 0 && (
                    <div className="col-span-full py-6 text-center text-green-100/40 text-sm">
                      No apps tracking statistics yet.
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-[#061e11] border border-green-900 rounded-2xl p-8 text-center flex flex-col items-center justify-center min-h-[200px]">
                 <Database size={48} className="text-amber-500 mb-4" />
                 <h2 className="text-xl font-bold mb-2">Connected to Firebase</h2>
                 <p className="text-green-100/50 max-w-md">Data is persisting in Firebase Cloud Firestore. Switch to the "Edit Apps" tab to manage your affiliate URLs, edit bonuses, upload logos/banners, or add new apps.</p>
              </div>
            </>
          ) : activeTab === 'analytics' ? (
             <>
               <header className="mb-10">
                 <h1 className="text-3xl font-bold tracking-tight text-white mb-2">Analytics</h1>
                 <p className="text-green-100/60 font-medium">Real-time performance metrics tracking total downloads, app card clicks, direct referral shares, and user engagement levels.</p>
               </header>

               <div className="grid grid-cols-2 lg:grid-cols-6 gap-6 mb-10">
                 <div className="bg-[#071c10] border border-green-800 p-6 rounded-2xl shadow-lg">
                   <h3 className="text-xs font-bold text-green-100/50 uppercase tracking-wider mb-1">Total Visitors</h3>
                   <p className="text-2xl font-extrabold text-white">{stats.totalVisitors}</p>
                 </div>
                 <div className="bg-[#071c10] border border-green-800 p-6 rounded-2xl shadow-lg">
                   <h3 className="text-xs font-bold text-green-100/50 uppercase tracking-wider mb-1">Unique Visitors</h3>
                   <p className="text-2xl font-extrabold text-[#22c55e]">{stats.uniqueVisitors}</p>
                 </div>
                 <div className="bg-[#071c10] border border-green-800 p-6 rounded-2xl shadow-lg">
                   <h3 className="text-xs font-bold text-green-100/50 uppercase tracking-wider mb-1">Detail Clicks</h3>
                   <p className="text-2xl font-extrabold text-white">{stats.detailClicks}</p>
                 </div>
                 <div className="bg-[#071c10] border border-green-800 p-6 rounded-2xl shadow-lg">
                   <h3 className="text-xs font-bold text-green-100/50 uppercase tracking-wider mb-1">Download Clicks</h3>
                   <p className="text-2xl font-extrabold text-amber-500">{stats.downloadClicksCount}</p>
                 </div>
                 <div className="bg-[#071c10] border border-green-800 p-6 rounded-2xl shadow-lg">
                   <h3 className="text-xs font-bold text-green-100/50 uppercase tracking-wider mb-1">Banner Clicks</h3>
                   <p className="text-2xl font-extrabold text-white">{stats.bannerClicks}</p>
                 </div>
                 <div className="bg-[#071c10] border border-green-800 p-6 rounded-2xl shadow-lg">
                   <h3 className="text-xs font-bold text-green-100/50 uppercase tracking-wider mb-1">Share Clicks</h3>
                   <p className="text-2xl font-extrabold text-amber-500">{stats.shareClicks}</p>
                 </div>
               </div>

               <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
                  <div className="bg-[#071c10] border border-green-800 rounded-2xl p-6 shadow-lg">
                     <h3 className="text-lg font-bold text-white mb-6">Top 10 Most Clicked Apps</h3>
                     <div className="space-y-4">
                        {stats.topClicked.map((app, index) => (
                           <div key={app.id} className="flex items-center justify-between border-b border-green-900/50 pb-4 last:border-0 last:pb-0">
                               <div className="flex items-center gap-3">
                                   <div className="w-8 h-8 rounded-full bg-green-900/40 text-green-400 flex items-center justify-center font-bold text-xs">{index + 1}</div>
                                   <div>
                                       <p className="font-bold text-white">{app.title}</p>
                                   </div>
                               </div>
                               <div className="text-right">
                                   <p className="font-bold text-green-50">{app.clicks}</p>
                                   <p className="text-xs text-green-100/40">clicks</p>
                               </div>
                           </div>
                        ))}
                     </div>
                  </div>

                  <div className="bg-[#071c10] border border-green-800 rounded-2xl p-6 shadow-lg">
                     <h3 className="text-lg font-bold text-white mb-6">Top 10 Most Downloaded</h3>
                     <div className="space-y-4">
                        {stats.topDownloaded.map((app, index) => (
                           <div key={app.id} className="flex items-center justify-between border-b border-amber-900/30 pb-4 last:border-0 last:pb-0">
                               <div className="flex items-center gap-3">
                                   <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xs">{index + 1}</div>
                                   <div>
                                       <p className="font-bold text-white">{app.title}</p>
                                   </div>
                               </div>
                               <div className="text-right">
                                   <p className="font-bold text-amber-400">{app.downloadClicks || 0}</p>
                                   <p className="text-xs text-green-100/40">downloads</p>
                               </div>
                           </div>
                        ))}
                     </div>
                  </div>
               </div>

               <div className="bg-[#071c10] border border-green-800 rounded-2xl overflow-hidden shadow-lg overflow-x-auto">
                 <div className="min-w-[700px]">
                   <div className="grid grid-cols-12 gap-4 p-4 border-b border-green-800 bg-[#061e11] text-xs font-bold text-green-100/50 uppercase tracking-wider">
                     <div className="col-span-4">App Name</div>
                     <div className="col-span-2 text-center">Total Clicks</div>
                     <div className="col-span-3 text-center">Get App Clicks</div>
                     <div className="col-span-3 text-right">Last Click Time</div>
                   </div>
                   
                   <div className="divide-y divide-green-900">
                     {games.map(listing => (
                        <div key={listing.id} className="grid grid-cols-12 gap-4 p-4 items-center hover:bg-[#0a2717] transition-colors">
                            <div className="col-span-4 font-bold text-white">
                               {listing.title}
                            </div>
                            <div className="col-span-2 text-center font-bold text-green-100">{listing.clicks}</div>
                            <div className="col-span-3 text-center font-bold text-amber-400">{listing.downloadClicks || 0}</div>
                            <div className="col-span-3 text-right text-sm text-green-100/60">
                               {listing.lastClickTime ? new Date(listing.lastClickTime).toLocaleString() : 'Never'}
                            </div>
                        </div>
                     ))}
                   </div>
                 </div>
               </div>
             </>
          ) : activeTab === 'images' ? (
            <>
              <header className="mb-10">
                <h1 className="text-3xl font-bold tracking-tight text-white mb-2">General Images Upload</h1>
                <p className="text-green-100/60">Upload screenshots, logos, banner images, or anything else you'd like to use in your listings. These are converted to highly optimized Base64 strings, perfectly suited for free, serverless databases with zero hosting costs.</p>
              </header>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Image Upload Input */}
                <div className="lg:col-span-1 bg-[#071c10] border border-green-800 p-6 rounded-2xl h-fit">
                  <h3 className="text-lg font-bold text-white mb-4">Upload New Image</h3>
                  <ImageUploader 
                    label="Drop or Click to Upload"
                    value=""
                    aspectRatio="rect"
                    onChange={(base64) => {
                      if (base64) {
                        const newList = [base64, ...uploadedImages];
                        setUploadedImages(newList);
                        localStorage.setItem('adminUploadedImages', JSON.stringify(newList));
                      }
                    }}
                    description="Supports png, jpg, jpeg. Resized & compressed automatically."
                  />
                  <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-400">
                    Once uploaded, you can copy the image data as a Base64 string and paste it into the Logo URL or Banner URL input field of any app listing!
                  </div>
                </div>

                {/* Uploaded Images Gallery */}
                <div className="lg:col-span-2 bg-[#071c10] border border-green-800 p-6 rounded-2xl">
                  <h3 className="text-lg font-bold text-white mb-6">Your Image Assets Library</h3>
                  
                  {uploadedImages.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {uploadedImages.map((img, i) => (
                        <div key={i} className="bg-[#05130b] border border-green-900 rounded-xl overflow-hidden p-3 relative flex flex-col justify-between">
                          <img src={img} alt="Asset" className="max-h-32 object-contain mx-auto rounded border border-green-900 bg-noise mb-3" referrerPolicy="no-referrer" />
                          
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(img);
                                setCopiedIndex(i);
                                setTimeout(() => setCopiedIndex(null), 2000);
                              }}
                              className="flex-1 py-1.5 text-xs font-bold leading-none bg-amber-500 hover:bg-amber-400 text-[#092212] rounded-lg transition-all flex items-center justify-center gap-1"
                            >
                              {copiedIndex === i ? (
                                <><Check size={12} /> Copied!</>
                              ) : (
                                <><Copy size={12} /> Copy Base64</>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const newList = uploadedImages.filter((_, iIdx) => iIdx !== i);
                                setUploadedImages(newList);
                                localStorage.setItem('adminUploadedImages', JSON.stringify(newList));
                              }}
                              className="p-1 px-2.5 text-xs font-bold bg-red-500 hover:bg-red-400 text-white rounded-lg transition-all"
                              title="Delete Asset"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-20 border-2 border-dashed border-green-900 rounded-xl">
                      <ImageIcon className="text-green-100/20 mx-auto mb-4" size={48} />
                      <p className="text-sm text-green-100/50">Your image assets library is empty. Upload your first general asset in the sidebar container.</p>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : activeTab === 'setup' ? (
            <>
              <header className="mb-10">
                <h1 className="text-3xl font-bold tracking-tight text-white mb-2">Firebase Setup & Migration</h1>
                <p className="text-green-100/60">Initialize and migrate your data to Cloud Firestore.</p>
              </header>

              <div className="bg-[#071c10] border border-amber-500/20 p-8 rounded-2xl shadow-lg max-w-2xl">
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-12 h-12 rounded-full bg-amber-500/10 flex items-center justify-center border border-amber-500/30">
                    <Database className="text-amber-500" size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Migrate Initial Data</h2>
                    <p className="text-green-100/60 text-sm">Upload the default demo database to Firebase.</p>
                  </div>
                </div>
                
                <p className="text-sm font-medium text-amber-500/80 mb-6 bg-amber-500/10 p-4 rounded-xl border border-amber-500/20">
                  Warning: If you migrate data again, it may overwrite existing records with the same ID.
                </p>

                <button 
                  onClick={handleMigrateData}
                  disabled={loading}
                  className="px-6 py-3 bg-gradient-to-r from-amber-600 to-amber-500 text-[#092212] rounded-xl font-bold transition-all shadow-lg shadow-amber-500/20 disabled:opacity-50"
                >
                  {loading ? 'Migrating...' : 'Run Migration -> Firebase'}
                </button>
                
                {migrationStatus.message && (
                  <div className={`mt-6 p-4 rounded-xl border font-medium text-sm ${
                    migrationStatus.type === 'success' ? 'bg-green-500/10 border-green-500/30 text-green-400' :
                    migrationStatus.type === 'error' ? 'bg-red-500/10 border-red-500/30 text-red-400' :
                    'bg-amber-500/10 border-amber-500/30 text-amber-500'
                  }`}>
                    {migrationStatus.message}
                  </div>
                )}
              </div>
            </>
          ) : activeTab === 'settings' ? (
             <>
               <header className="mb-10">
                 <h1 className="text-3xl font-bold tracking-tight text-white mb-2">AdSense & Banners Settings</h1>
                 <p className="text-green-100/60 font-medium">Manage your Google AdSense code blocks, turn ads on/off, and customize homepage slide banners.</p>
               </header>

               <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                 {/* AdSense configuration column */}
                 <div className="bg-[#071c10] border border-green-800 p-6 rounded-2xl shadow-lg relative h-fit">
                    <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                      <Settings className="text-amber-500" size={18} /> AdSense Code Manager
                    </h3>
                    
                    {settings ? (
                      <div className="space-y-4">
                        <div className="bg-[#05130b] p-4 rounded-xl border border-green-900/50">
                          <label className="flex items-center gap-2.5 text-xs font-bold text-green-100/80 uppercase tracking-wider cursor-pointer">
                            <input 
                              type="checkbox" 
                              checked={settings.adsenseEnabled}
                              onChange={(e) => setSettings({ ...settings, adsenseEnabled: e.target.checked })}
                              className="accent-amber-500 rounded w-4 h-4 cursor-pointer"
                            />
                            <span>Enable Google AdSense Ads</span>
                          </label>
                          <p className="text-[10px] text-green-100/40 mt-1.5 ml-6">Toggle ads display globally across the entire directory website.</p>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-green-100/60 uppercase tracking-wider mb-1.5">Global Website Referral Base URL (Optional)</label>
                          <input 
                            type="text"
                            value={settings.websiteReferralUrl || ''}
                            onChange={(e) => setSettings({ ...settings, websiteReferralUrl: e.target.value })}
                            placeholder="e.g. https://yourreferraldomain.com"
                            className="w-full bg-[#05130b] border border-green-900 rounded-xl p-3 text-xs text-green-50 focus:border-amber-500/50 outline-none"
                          />
                          <p className="text-[10px] text-green-100/40 mt-1">If left blank, defaults to current address: {window.location.origin}</p>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-green-100/60 uppercase tracking-wider mb-1.5">Top Banner Ad Code</label>
                          <textarea 
                            rows={3}
                            value={settings.adsenseTopCode}
                            onChange={(e) => setSettings({ ...settings, adsenseTopCode: e.target.value })}
                            placeholder="Paste AdSense HTML/JS snippet here"
                            className="w-full bg-[#05130b] border border-green-900 rounded-xl p-3 text-xs text-green-50 focus:border-amber-500/50 outline-none font-mono"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-green-100/60 uppercase tracking-wider mb-1.5">Middle Ad Code</label>
                          <textarea 
                            rows={3}
                            value={settings.adsenseMiddleCode}
                            onChange={(e) => setSettings({ ...settings, adsenseMiddleCode: e.target.value })}
                            placeholder="Paste AdSense HTML/JS snippet here"
                            className="w-full bg-[#05130b] border border-green-900 rounded-xl p-3 text-xs text-green-50 focus:border-amber-500/50 outline-none font-mono"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-green-100/60 uppercase tracking-wider mb-1.5">Bottom Footer Ad Code</label>
                          <textarea 
                            rows={3}
                            value={settings.adsenseBottomCode}
                            onChange={(e) => setSettings({ ...settings, adsenseBottomCode: e.target.value })}
                            placeholder="Paste AdSense HTML/JS snippet here"
                            className="w-full bg-[#05130b] border border-green-900 rounded-xl p-3 text-xs text-green-50 focus:border-amber-500/50 outline-none font-mono"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-green-100/60 uppercase tracking-wider mb-1.5">App Details Overlay Ad Code</label>
                          <textarea 
                            rows={3}
                            value={settings.adsenseDetailsCode}
                            onChange={(e) => setSettings({ ...settings, adsenseDetailsCode: e.target.value })}
                            placeholder="Paste AdSense HTML/JS snippet here"
                            className="w-full bg-[#05130b] border border-green-900 rounded-xl p-3 text-xs text-green-50 focus:border-amber-500/50 outline-none font-mono"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={async () => {
                            setIsSavingSettings(true);
                            try {
                              await saveSettings(settings);
                              alert("Settings saved successfully to Firestore!");
                            } catch (e) {
                              alert("Failed to save settings. Please try again.");
                            } finally {
                              setIsSavingSettings(false);
                            }
                          }}
                          disabled={isSavingSettings}
                          className="w-full py-3.5 bg-gradient-to-t from-amber-600 to-amber-500 disabled:opacity-50 text-[#05130b] hover:from-amber-500 hover:to-amber-400 font-extrabold rounded-xl text-xs uppercase tracking-wider transition-all shadow-md mt-4"
                        >
                          {isSavingSettings ? 'Saving Settings...' : 'Save All Settings'}
                        </button>
                      </div>
                    ) : (
                      <div className="py-12 text-center text-sm text-green-100/40">Loading settings...</div>
                    )}
                 </div>

                 {/* Banners slider manager column */}
                 <div className="bg-[#071c10] border border-green-800 p-6 rounded-2xl shadow-lg flex flex-col justify-between h-fit">
                    <div>
                      <h3 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
                        <ImageIcon className="text-amber-500" size={18} /> Homepage Banner Manager
                      </h3>
                      <p className="text-green-100/50 text-xs mb-6">Upload decorative landscape banners displayed inside the carousel slideshow at the top of your homepage.</p>
                      
                      <div className="space-y-6">
                        <div>
                          <label className="block text-xs font-bold text-green-100/60 uppercase tracking-wider mb-2">Upload Slide Banner Image</label>
                          <ImageUploader 
                            label="Drop or Click to Upload Banner"
                            description="High-resolution landscape (e.g. 1200x400 px) recommended"
                            aspectRatio="rect"
                            value={selectedBannerBase64}
                            onChange={(base64) => setSelectedBannerBase64(base64)}
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-green-100/60 uppercase tracking-wider mb-1.5">Click URL Redirect (Optional)</label>
                          <input 
                            type="text"
                            value={newBannerClickUrl}
                            onChange={(e) => setNewBannerClickUrl(e.target.value)}
                            placeholder="e.g. https://yourcasinoapp.com/signup"
                            className="w-full bg-[#05130b] border border-green-900 rounded-xl p-3 text-xs text-green-50 focus:border-amber-500/50 outline-none"
                          />
                          <p className="text-[10px] text-green-100/40 mt-1">If set, clicking the banner will open this custom page, app or affiliate link inside a new window.</p>
                        </div>

                        <button
                          type="button"
                          onClick={async () => {
                            if (!selectedBannerBase64) {
                              alert("Please select or drop a banner image first.");
                              return;
                            }
                            if (settings) {
                              const newSlide = { imageUrl: selectedBannerBase64, clickUrl: newBannerClickUrl };
                              const newBanners = [...settings.homepageBanners, newSlide];
                              const updated = { ...settings, homepageBanners: newBanners };
                              setSettings(updated);
                              setIsSavingSettings(true);
                              try {
                                await saveSettings(updated);
                                alert("Banner slide added and saved successfully!");
                                setSelectedBannerBase64('');
                                setNewBannerClickUrl('');
                              } catch (e) {
                                alert("Failed to save banner settings. Please try again.");
                              } finally {
                                setIsSavingSettings(false);
                              }
                            }
                          }}
                          disabled={isSavingSettings || !selectedBannerBase64}
                          className="w-full py-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-[#05130b] font-extrabold rounded-xl text-xs uppercase tracking-wider transition-all"
                        >
                          Add Banner Slide
                        </button>

                        {settings && settings.homepageBanners.length > 0 && (
                          <div className="mt-6 border-t border-green-900/45 pt-6">
                            <h4 className="text-xs font-bold text-amber-500 uppercase tracking-widest mb-3">Live Slide Banners ({settings.homepageBanners.length})</h4>
                            <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
                              {settings.homepageBanners.map((slide, sIdx) => {
                                const bannerUrl = typeof slide === 'string' ? slide : slide?.imageUrl || '';
                                const bannerClickUrl = typeof slide === 'string' ? '' : slide?.clickUrl || '';
                                return (
                                  <div key={sIdx} className="bg-[#05130b] border border-green-905 p-3 rounded-xl relative flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 overflow-hidden">
                                      <img src={bannerUrl} className="w-16 h-8 rounded object-cover border border-green-850 shrink-0" alt="" referrerPolicy="no-referrer" />
                                      <div className="truncate">
                                        <p className="text-xs text-white font-bold truncate">Banner Slide #{sIdx + 1}</p>
                                        <p className="text-[10px] text-green-100/40 truncate">
                                          {bannerClickUrl ? `Redirect: ${bannerClickUrl}` : 'Home top slot slider'}
                                        </p>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        if (confirm("Are you sure you want to delete this banner slide?")) {
                                          const newBanners = settings.homepageBanners.filter((_, idx) => idx !== sIdx);
                                          const updated = { ...settings, homepageBanners: newBanners };
                                          setSettings(updated);
                                          setIsSavingSettings(true);
                                          try {
                                            await saveSettings(updated);
                                            alert("Banner deleted successfully!");
                                          } catch(e) {}
                                          setIsSavingSettings(false);
                                        }
                                      }}
                                      className="p-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg shrink-0 transition-colors"
                                      title="Delete Slide"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        
                        {(!settings || settings.homepageBanners.length === 0) && (
                          <div className="text-center py-10 rounded-xl border-2 border-dashed border-green-900/60 text-green-100/40 text-xs">
                            No custom slide banners uploaded. Utilizing default gradient slots.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </>
          ) : activeTab === 'reports' ? (
            <>
              {/* Reports Dashboard Panel */}
              <header className="mb-10">
                <h1 className="text-3xl font-bold tracking-tight text-white mb-2">User Feedback & Link Reports</h1>
                <p className="text-green-100/60 font-medium font-sans">Monitor broken referral links, download issues, and overall user feedback reporting stats.</p>
              </header>

              {/* Reports Statistics Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
                <div className="bg-[#071c10] border border-green-900/60 p-5 rounded-2xl shadow-lg relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-1 bg-green-500/30"></div>
                  <p className="text-xs font-bold text-green-100/50 uppercase tracking-wider mb-1">Total Reports</p>
                  <p className="text-3xl font-extrabold text-white">{reports.length}</p>
                  <p className="text-[10px] text-green-100/30 mt-1">Submitted in total</p>
                </div>

                <div className="bg-[#071c10] border border-green-900/60 p-5 rounded-2xl shadow-lg relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-1 bg-red-500/40"></div>
                  <p className="text-xs font-bold text-green-100/50 uppercase tracking-wider mb-1">Unresolved Reports</p>
                  <div className="flex items-center gap-2">
                    <p className="text-3xl font-extrabold text-red-400">{reports.filter(r => r.status === 'unresolved').length}</p>
                    {reports.filter(r => r.status === 'unresolved').length > 0 && (
                      <span className="bg-red-500/10 text-red-400 border border-red-500/20 text-[10px] px-1.5 py-0.5 rounded-md font-bold animate-pulse">Needs attention</span>
                    )}
                  </div>
                  <p className="text-[10px] text-green-100/30 mt-1">Active reported link issues</p>
                </div>

                <div className="bg-[#071c10] border border-green-900/60 p-5 rounded-2xl shadow-lg relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-1 bg-amber-500/40"></div>
                  <p className="text-xs font-bold text-green-100/50 uppercase tracking-wider mb-1">Apps with Active Issues</p>
                  <p className="text-3xl font-extrabold text-amber-400">
                    {Array.from(new Set(reports.filter(r => r.status === 'unresolved').map(r => r.appId))).length}
                  </p>
                  <p className="text-[10px] text-green-100/30 mt-1">Distinct apps with open reports</p>
                </div>

                <div className="bg-[#071c10] border border-green-900/60 p-5 rounded-2xl shadow-lg relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-1 bg-emerald-500/40"></div>
                  <p className="text-xs font-bold text-green-100/50 uppercase tracking-wider mb-1">Resolved Issues</p>
                  <p className="text-3xl font-extrabold text-emerald-400">{reports.filter(r => r.status === 'resolved').length}</p>
                  <p className="text-[10px] text-green-100/30 mt-1">Successfully marked fixed by admin</p>
                </div>
              </div>

              {/* Reports List and App Breakdown Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Reports Feed */}
                <div className="lg:col-span-2 bg-[#071c10] border border-green-800 p-6 rounded-2xl shadow-xl flex flex-col min-h-[400px]">
                  <div className="flex justify-between items-center mb-6">
                    <div>
                      <h3 className="text-lg font-bold text-white">Latest Problem Reports</h3>
                      <p className="text-green-100/50 text-xs">Real-time alerts submitted by visitors on individual apps.</p>
                    </div>
                  </div>

                  <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1">
                    {reports.map((rpt) => {
                      const appUnresolvedCount = reports.filter(r => r.appId === rpt.appId && r.status === 'unresolved').length;
                      return (
                        <div key={rpt.id} className={`p-4 rounded-xl border transition-all ${
                          rpt.status === 'resolved' 
                            ? 'bg-[#05130b]/40 border-green-900/30 opacity-70' 
                            : appUnresolvedCount >= 2 
                              ? 'bg-red-500/5 border-red-500/30 animate-pulse' 
                              : 'bg-[#092515]/60 border-green-950 hover:border-green-900'
                        }`}>
                          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-2">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="font-bold text-white text-sm shrink-0">{rpt.appTitle}</h4>
                                <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                                  rpt.status === 'resolved' 
                                    ? 'bg-green-500/20 text-green-400 border border-green-500/30' 
                                    : 'bg-red-500/20 text-red-400 border border-red-500/30'
                                }`}>
                                  {rpt.status}
                                </span>
                                {rpt.status === 'unresolved' && appUnresolvedCount >= 2 && (
                                  <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md flex items-center gap-1 shrink-0">
                                    <AlertTriangle size={10} /> Multiple Reports ({appUnresolvedCount})
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-green-100/40 mt-0.5">
                                Submitted on {new Date(rpt.createdAt).toLocaleString()}
                              </p>
                            </div>

                            {rpt.status === 'unresolved' && (
                              <button
                                onClick={() => handleMarkFixed(rpt.id!)}
                                className="px-3.5 py-1.5 text-xs font-bold bg-amber-500 text-[#05130b] hover:bg-amber-400 rounded-lg shadow-md transition-all uppercase tracking-wider shrink-0"
                              >
                                Mark Fixed
                              </button>
                            )}
                          </div>

                          <div className="bg-[#05130b]/85 border border-green-905 p-3 rounded-xl mt-3">
                            <span className="text-[10px] font-bold text-amber-500 uppercase tracking-widest block mb-1">Issue Type</span>
                            <p className="text-xs text-white font-medium">{rpt.issueType}</p>
                          </div>

                          {rpt.comment && (
                            <div className="mt-3 pl-3 border-l-2 border-green-900/60">
                              <span className="text-[10px] font-semibold text-green-100/40 uppercase block">Details</span>
                              <p className="text-xs text-green-100/70 italic mt-1 leading-relaxed">"{rpt.comment}"</p>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {reports.length === 0 && (
                      <div className="flex-1 flex flex-col items-center justify-center p-12 text-center text-green-100/40">
                        <MessageSquare size={36} className="text-green-900/50 mb-3" />
                        <p className="text-sm font-medium">No reports submitted yet.</p>
                        <p className="text-xs text-green-100/30 mt-1">Excellent! All download referral links are fully functional.</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Reports Sidebar (Reports by App Summary) */}
                <div className="space-y-6">
                  <div className="bg-[#071c10] border border-green-800 p-6 rounded-2xl shadow-xl">
                    <h3 className="text-lg font-bold text-white mb-2">Reports by App</h3>
                    <p className="text-green-100/50 text-xs mb-6">Total number of open / unresolved complaints per app.</p>

                    <div className="space-y-3">
                      {games.map(game => {
                        const appUnresolved = reports.filter(r => r.appId === game.id && r.status === 'unresolved');
                        const totalAppReports = reports.filter(r => r.appId === game.id).length;
                        
                        if (totalAppReports === 0) return null;

                        return (
                          <div key={game.id} className="flex items-center justify-between p-3 rounded-xl bg-[#05130b] border border-green-905">
                            <div className="overflow-hidden pr-3">
                              <p className="text-xs font-bold text-white truncate">{game.title}</p>
                              <p className="text-[10px] text-green-100/40 mt-0.5">Category: {game.category}</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {appUnresolved.length >= 2 && (
                                <AlertCircle size={14} className="text-red-500 animate-bounce" title="Received multiple unresolved reports!" />
                              )}
                              <span className={`text-xs font-bold px-2 py-0.5 rounded ${
                                appUnresolved.length > 0 ? 'bg-red-500/10 text-red-400' : 'bg-green-500/10 text-green-400'
                              }`}>
                                {appUnresolved.length} unresolved ({totalAppReports} total)
                              </span>
                            </div>
                          </div>
                        );
                      })}

                      {reports.length === 0 && (
                        <div className="text-center py-6 text-green-100/40 text-xs">
                          No active complaints found.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <header className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
                <div>
                  <h1 className="text-3xl font-bold tracking-tight text-white mb-2">App Management</h1>
                  <p className="text-green-100/60">Update affiliate and download links, change bonuses, and add new apps.</p>
                </div>
                <button 
                  onClick={() => {
                    setIsAddingNew(true);
                    setEditingGame({ 
                      id: 0, 
                      title: '', 
                      category: 'Rummy', 
                      bonus: '', 
                      trending: false, 
                      iconType: 'cards', 
                      link: '', 
                      clicks: 0, 
                      logoUrl: '',
                      bannerUrl: '',
                      description: '',
                      buttonText: ''
                    });
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-[#092212] rounded-xl font-bold transition-all shadow-lg shadow-amber-500/20"
                >
                  <PlusCircle size={18} /> Add App
                </button>
              </header>

              {editingGame ? (
                /* EDIT/ADD FORM */
                <form onSubmit={saveEditedGame} className="bg-[#071c10] border border-amber-500/50 rounded-2xl p-6 shadow-xl relative overflow-hidden mb-8">
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500 to-amber-300"></div>
                  <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl font-bold text-white">{isAddingNew ? 'Add New App' : `Editing: ${editingGame.title}`}</h2>
                    <button type="button" onClick={() => { setEditingGame(null); setIsAddingNew(false); }} className="p-2 hover:bg-[#0a2717] rounded-full text-green-100/60 hover:text-white transition-colors">
                      <X size={20} />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-xs font-bold text-green-100/50 uppercase tracking-wider mb-2">App Title / Name</label>
                      <input 
                        required
                        type="text" 
                        value={editingGame.title}
                        onChange={(e) => setEditingGame({...editingGame, title: e.target.value})}
                        className="w-full bg-[#05130b] border border-green-800 focus:border-amber-500/50 focus:ring-0 rounded-lg px-4 py-3 text-sm text-white placeholder-green-100/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-green-100/50 uppercase tracking-wider mb-2">Category</label>
                      <select 
                        value={editingGame.category}
                        onChange={(e) => setEditingGame({...editingGame, category: e.target.value})}
                        className="w-full bg-[#05130b] border border-green-800 focus:border-amber-500/50 focus:ring-0 rounded-lg px-4 py-3 text-sm text-white"
                      >
                        <option value="Rummy">Rummy</option>
                        <option value="Slots">Slots</option>
                        <option value="Spin">Spin</option>
                        <option value="Arcade">Arcade</option>
                        <option value="Games">Games</option>
                        <option value="VIP">VIP</option>
                        <option value="Casino">Casino</option>
                        <option value="Betting">Betting</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-green-100/50 uppercase tracking-wider mb-2">Welcome Bonus Text</label>
                      <input 
                        required
                        type="text" 
                        value={editingGame.bonus}
                        placeholder="e.g. ₹500 Bonus"
                        onChange={(e) => setEditingGame({...editingGame, bonus: e.target.value})}
                        className="w-full bg-[#05130b] border border-green-800 focus:border-amber-500/50 focus:ring-0 rounded-lg px-4 py-3 text-sm text-white placeholder-green-100/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-green-100/50 uppercase tracking-wider mb-2">Change Button Text</label>
                      <input 
                        type="text" 
                        value={editingGame.buttonText || ''}
                        placeholder="e.g. Get App, Play Now, Download (default is 'Get App')"
                        onChange={(e) => setEditingGame({...editingGame, buttonText: e.target.value})}
                        className="w-full bg-[#05130b] border border-green-800 focus:border-amber-500/50 focus:ring-0 rounded-lg px-4 py-3 text-sm text-white placeholder-green-100/20"
                      />
                    </div>
                    
                    <div className="md:col-span-2">
                       <label className="block text-xs font-bold text-green-100/50 uppercase tracking-wider mb-2">Referral / Affiliate Link</label>
                       <div className="relative">
                         <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-green-100/40" size={16} />
                         <input 
                           required
                           type="text" 
                           value={editingGame.link}
                           placeholder="https://..."
                           onChange={(e) => setEditingGame({...editingGame, link: e.target.value})}
                           className="w-full bg-[#05130b] border border-green-800 focus:border-amber-500/50 focus:ring-0 rounded-lg pl-10 pr-4 py-3 text-sm text-white placeholder-green-100/20"
                         />
                       </div>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-green-100/50 uppercase tracking-wider mb-2">App Description</label>
                      <textarea
                        rows={3}
                        value={editingGame.description || ''}
                        placeholder="Provide detailed description or reviews for this application..."
                        onChange={(e) => setEditingGame({...editingGame, description: e.target.value})}
                        className="w-full bg-[#05130b] border border-green-800 focus:border-amber-500/50 focus:ring-0 rounded-lg px-4 py-3 text-sm text-white placeholder-green-100/20"
                      ></textarea>
                    </div>

                    {/* Logo Upload Section */}
                    <div>
                      <ImageUploader 
                        label="Upload App Logo / Icon"
                        value={editingGame.logoUrl || ''}
                        aspectRatio="square"
                        onChange={(val) => setEditingGame({...editingGame, logoUrl: val})}
                        description="Drag and drop or choose file to set the listing logo instantly."
                      />
                      <div className="mt-2">
                        <label className="block text-[10px] font-bold text-green-100/30 uppercase tracking-wider mb-1">Logo URL Pastelink (Alternative)</label>
                        <input 
                          type="text" 
                          value={editingGame.logoUrl || ''}
                          placeholder="Or paste direct image link here"
                          onChange={(e) => setEditingGame({...editingGame, logoUrl: e.target.value})}
                          className="w-full bg-[#05130b] border border-green-800 focus:border-amber-500/50 focus:ring-0 rounded-lg px-3 py-1.5 text-xs text-white placeholder-green-100/20"
                        />
                      </div>
                    </div>

                    {/* Banner Image Upload Section */}
                    <div>
                      <ImageUploader 
                        label="Upload Banner Image"
                        value={editingGame.bannerUrl || ''}
                        aspectRatio="rect"
                        onChange={(val) => setEditingGame({...editingGame, bannerUrl: val})}
                        description="Drag and drop or choose file for the detail banner (1000x400 recommendations)."
                      />
                      <div className="mt-2">
                        <label className="block text-[10px] font-bold text-green-100/30 uppercase tracking-wider mb-1">Banner URL Pastelink (Alternative)</label>
                        <input 
                          type="text" 
                          value={editingGame.bannerUrl || ''}
                          placeholder="Or paste direct image link here"
                          onChange={(e) => setEditingGame({...editingGame, bannerUrl: e.target.value})}
                          className="w-full bg-[#05130b] border border-green-800 focus:border-amber-500/50 focus:ring-0 rounded-lg px-3 py-1.5 text-xs text-white placeholder-green-100/20"
                        />
                      </div>
                    </div>

                    <div className="md:col-span-2 text-amber-300 font-bold bg-amber-500/10 border border-amber-500/30 p-4 rounded-xl flex items-center justify-between">
                       <span>Make this app Trending?</span>
                       <input 
                          type="checkbox"
                          checked={editingGame.trending}
                          onChange={(e) => setEditingGame({...editingGame, trending: e.target.checked})}
                          className="w-5 h-5 bg-[#05130b] border-green-800 rounded checked:bg-amber-500 focus:ring-0 focus:ring-offset-0"
                       />
                    </div>
                  </div>

                  <div className="mt-8 flex justify-end gap-4">
                     <button type="button" onClick={() => { setEditingGame(null); setIsAddingNew(false); }} className="px-6 py-2.5 rounded-xl text-green-50 hover:bg-[#0a2717] font-bold transition-all border border-transparent">
                       Cancel
                     </button>
                     <button type="submit" className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#092212] rounded-xl font-bold transition-all flex items-center gap-2 shadow-lg shadow-amber-500/20">
                       <Save size={18} /> {isAddingNew ? 'Create App' : 'Save Changes'}
                     </button>
                  </div>
                </form>
              ) : null}

              {/* LISTINGS TABLE */}
              <div className="bg-[#071c10] border border-green-800 rounded-2xl overflow-hidden shadow-lg overflow-x-auto">
                <div className="min-w-[700px]">
                  <div className="grid grid-cols-12 gap-4 p-4 border-b border-green-800 bg-[#061e11] text-xs font-bold text-green-100/50 uppercase tracking-wider">
                    <div className="col-span-3">App Name</div>
                    <div className="col-span-5">Referral Link</div>
                    <div className="col-span-2 text-center">Bonus</div>
                    <div className="col-span-2 text-right">Actions</div>
                  </div>
                  
                  <div className="divide-y divide-green-900">
                    {games.map(listing => (
                      <div key={listing.id} className={`grid grid-cols-12 gap-4 p-4 items-center transition-colors ${editingGame?.id === listing.id ? 'bg-[#0a2717]' : 'hover:bg-[#0a2717]'}`}>
                        <div className="col-span-3 font-bold text-white flex items-center gap-2">
                          {listing.logoUrl ? (
                            <img src={listing.logoUrl} className="w-8 h-8 rounded border border-green-800 object-cover" alt="logo" />
                          ) : (
                            <div className="w-8 h-8 rounded border border-green-800 bg-[#05130b] flex items-center justify-center shrink-0">
                              <ImageIcon size={14} className="text-green-100/30" />
                            </div>
                          )}
                          <span className="truncate">{listing.title}</span>
                        </div>
                        <div className="col-span-5">
                          <input 
                            type="text" 
                            value={listing.link}
                            onChange={(e) => handleLinkUpdate(listing.id, e.target.value)}
                            placeholder="Paste your referral link here..."
                            className="w-full bg-[#05130b] border border-green-800 focus:border-amber-500/50 focus:ring-0 rounded-lg px-3 py-2 text-sm text-green-50 placeholder-green-100/20"
                          />
                        </div>
                        <div className="col-span-2 text-center text-sm font-medium text-amber-400 truncate px-2">{listing.bonus}</div>
                        <div className="col-span-2 flex justify-end gap-1">
                          <button 
                            onClick={() => { setEditingGame(listing); setIsAddingNew(false); }}
                            className="p-2 text-amber-500 hover:text-amber-400 hover:bg-amber-500/10 rounded border border-transparent hover:border-amber-500/30 transition-all"
                            title="Edit full details"
                          >
                            <Edit size={16} />
                          </button>
                          <button 
                            onClick={() => handleDelete(listing.id)}
                            className="p-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded border border-transparent hover:border-red-500/30 transition-all"
                            title="Delete App"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                    
                    {games.length === 0 && (
                      <div className="p-8 text-center text-green-100/40 text-sm">
                        No apps found. Click "Add App" to create one.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </main>
      
      <Footer />
    </div>
  );
}
