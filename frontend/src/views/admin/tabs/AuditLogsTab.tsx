import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import { 
  ShieldCheck, Search, Download, FileSpreadsheet, FileCode, 
  RefreshCw, Clock, User, Filter, Activity, Server, AlertCircle, 
  CheckCircle, ArrowUpDown
} from 'lucide-react';
import { formatDisplayDateTime, formatDisplayDate, formatDisplayTime } from '../../../utils/dateTimeUtils';

interface AuditLogItem {
  id: number;
  timestamp: string;
  user_name: string;
  user_email: string;
  user_role?: string;
  action: string;
  entity_type: string;
  entity_id: number | null;
  description: string;
  ip_address: string;
  metadata?: any;
}

export const AuditLogsTab: React.FC = () => {
  const [search, setSearch] = useState('');
  const [selectedAction, setSelectedAction] = useState('ALL');
  const [selectedRole, setSelectedRole] = useState('ALL');
  const [selectedEntity, setSelectedEntity] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 25;

  // 1. Fetch Audit Logs from API
  const { data: logs = [], isLoading, isFetching, refetch } = useQuery<AuditLogItem[]>({
    queryKey: ['admin-audit-logs'],
    refetchInterval: 5000, // Poll every 5s for live actions
    queryFn: async () => {
      const res = await api.get('users/audit-logs/');
      return res.data;
    }
  });

  // 2. Filter logs
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      const q = search.toLowerCase().trim();
      const matchesSearch = !q || 
        log.user_name.toLowerCase().includes(q) ||
        log.user_email.toLowerCase().includes(q) ||
        log.description.toLowerCase().includes(q) ||
        (log.entity_type && log.entity_type.toLowerCase().includes(q)) ||
        (log.ip_address && log.ip_address.includes(q));

      const matchesAction = selectedAction === 'ALL' || log.action.toUpperCase() === selectedAction.toUpperCase();
      const matchesRole = selectedRole === 'ALL' || (log.user_role || 'SYSTEM').toUpperCase() === selectedRole.toUpperCase();
      const matchesEntity = selectedEntity === 'ALL' || (log.entity_type || '').toLowerCase() === selectedEntity.toLowerCase();

      return matchesSearch && matchesAction && matchesRole && matchesEntity;
    });
  }, [logs, search, selectedAction, selectedRole, selectedEntity]);

  // Pagination
  const totalPages = Math.ceil(filteredLogs.length / pageSize) || 1;
  const paginatedLogs = filteredLogs.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // 3. Export to CSV
  const exportToCsv = () => {
    if (filteredLogs.length === 0) {
      toast.error('No logs available to export.');
      return;
    }

    const headers = ['Log ID', 'Timestamp', 'User Name', 'User Email', 'Role', 'Action Type', 'Target Entity', 'Activity Description', 'IP Address'];
    const rows = filteredLogs.map(l => [
      l.id,
      formatDisplayDateTime(l.timestamp),
      `"${(l.user_name || '').replace(/"/g, '""')}"`,
      `"${(l.user_email || '').replace(/"/g, '""')}"`,
      l.user_role || 'SYSTEM',
      l.action || '',
      `"${(l.entity_type || '').replace(/"/g, '""')}"`,
      `"${(l.description || '').replace(/"/g, '""')}"`,
      l.ip_address || ''
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Audit_Logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${filteredLogs.length} audit logs as CSV.`);
  };

  // 4. Export to JSON
  const exportToJson = () => {
    if (filteredLogs.length === 0) {
      toast.error('No logs available to export.');
      return;
    }

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(filteredLogs, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `Audit_Logs_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    toast.success(`Downloaded ${filteredLogs.length} audit logs as JSON.`);
  };

  // Unique actions, entities, roles for filters
  const uniqueEntities = useMemo(() => {
    const set = new Set<string>();
    logs.forEach(l => { if (l.entity_type) set.add(l.entity_type); });
    return Array.from(set);
  }, [logs]);

  // Action badge color helper
  const getActionBadge = (action: string) => {
    switch (action.toUpperCase()) {
      case 'CREATE':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
      case 'UPDATE':
        return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20';
      case 'DELETE':
        return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20';
      case 'LOGIN':
        return 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20';
      case 'GRADE':
      case 'SUBMIT':
        return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
      default:
        return 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20';
    }
  };

  // Role badge helper
  const getRoleBadge = (role?: string) => {
    switch ((role || '').toUpperCase()) {
      case 'SUPER_ADMIN':
        return 'bg-purple-100 dark:bg-purple-950/50 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-800';
      case 'STAFF':
        return 'bg-amber-100 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      case 'STUDENT':
        return 'bg-sky-100 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  return (
    <div className="space-y-6 text-xs max-w-7xl mx-auto pb-16">
      
      {/* ── HEADER & STATS ── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-card border border-border p-5 rounded-2xl shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold shadow-xs">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
                Audit Logs & Security Ledger
              </h1>
              <p className="text-muted-foreground text-xs mt-0.5 font-normal">
                Real-time chronological forensic ledger tracking who did what across the platform.
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls: Refresh & Export / Download */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="px-3 py-2 rounded-xl border border-border bg-background hover:bg-muted font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
            title="Refresh logs"
          >
            <RefreshCw size={13} className={isFetching ? 'animate-spin text-primary' : ''} />
            <span>Refresh</span>
          </button>

          {/* Download CSV */}
          <button
            onClick={exportToCsv}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
            title="Download CSV Spreadsheet"
          >
            <FileSpreadsheet size={14} className="text-emerald-400 dark:text-emerald-600" />
            <span>Download CSV</span>
          </button>

          {/* Download JSON */}
          <button
            onClick={exportToJson}
            className="px-3 py-2 rounded-xl border border-border bg-background hover:bg-muted font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
            title="Download Raw JSON"
          >
            <FileCode size={14} className="text-blue-500" />
            <span>JSON</span>
          </button>
        </div>
      </div>

      {/* ── METRIC TILES ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-card border border-border space-y-1">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block">Total Recorded Actions</span>
          <span className="text-2xl font-black text-foreground">{logs.length.toLocaleString()}</span>
        </div>
        <div className="p-4 rounded-2xl bg-card border border-border space-y-1">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block">Matching Filter</span>
          <span className="text-2xl font-black text-primary">{filteredLogs.length.toLocaleString()}</span>
        </div>
        <div className="p-4 rounded-2xl bg-card border border-border space-y-1">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block">Unique Entities</span>
          <span className="text-2xl font-black text-foreground">{uniqueEntities.length}</span>
        </div>
        <div className="p-4 rounded-2xl bg-card border border-border space-y-1">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block">Ledger Status</span>
          <div className="flex items-center gap-1.5 pt-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Live Recording</span>
          </div>
        </div>
      </div>

      {/* ── SEARCH & FILTER CONTROLS ── */}
      <div className="p-4 rounded-2xl bg-muted/30 border border-border/70 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {/* Search Input */}
          <div className="relative">
            <Search size={14} className="absolute left-3.5 top-3 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
              placeholder="Search user, email, action, IP..."
              className="w-full h-10 pl-10 pr-3 bg-background border border-border rounded-xl text-xs outline-none focus:border-primary/50 transition-all"
            />
          </div>

          {/* Action Filter */}
          <div>
            <select
              value={selectedAction}
              onChange={(e) => { setSelectedAction(e.target.value); setCurrentPage(1); }}
              className="w-full h-10 px-3 bg-background border border-border rounded-xl text-xs font-bold text-foreground outline-none cursor-pointer focus:border-primary/50"
            >
              <option value="ALL">All Actions (CREATE, UPDATE, DELETE...)</option>
              <option value="CREATE">CREATE Operations</option>
              <option value="UPDATE">UPDATE Operations</option>
              <option value="DELETE">DELETE Operations</option>
              <option value="LOGIN">LOGIN Operations</option>
              <option value="GRADE">GRADE & EVALUATION</option>
            </select>
          </div>

          {/* Role Filter */}
          <div>
            <select
              value={selectedRole}
              onChange={(e) => { setSelectedRole(e.target.value); setCurrentPage(1); }}
              className="w-full h-10 px-3 bg-background border border-border rounded-xl text-xs font-bold text-foreground outline-none cursor-pointer focus:border-primary/50"
            >
              <option value="ALL">All Roles (Admin, Staff, Student)</option>
              <option value="SUPER_ADMIN">SUPER ADMIN</option>
              <option value="STAFF">STAFF / INSTRUCTOR</option>
              <option value="STUDENT">STUDENT</option>
              <option value="SYSTEM">SYSTEM</option>
            </select>
          </div>

          {/* Target Entity Filter */}
          <div>
            <select
              value={selectedEntity}
              onChange={(e) => { setSelectedEntity(e.target.value); setCurrentPage(1); }}
              className="w-full h-10 px-3 bg-background border border-border rounded-xl text-xs font-bold text-foreground outline-none cursor-pointer focus:border-primary/50"
            >
              <option value="ALL">All Target Models</option>
              {uniqueEntities.map(ent => (
                <option key={ent} value={ent}>{ent}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Clear Filters Helper */}
        {(search || selectedAction !== 'ALL' || selectedRole !== 'ALL' || selectedEntity !== 'ALL') && (
          <div className="flex items-center justify-between text-xs pt-1 border-t border-border/40">
            <span className="text-muted-foreground">
              Showing <strong>{filteredLogs.length}</strong> filtered results out of {logs.length}
            </span>
            <button
              onClick={() => {
                setSearch('');
                setSelectedAction('ALL');
                setSelectedRole('ALL');
                setSelectedEntity('ALL');
                setCurrentPage(1);
              }}
              className="text-primary hover:underline font-bold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {/* ── AUDIT LOGS TABLE ── */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="min-w-[700px] w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-muted-foreground uppercase text-[10px] font-extrabold tracking-wider">
                <th className="py-3 px-4">Timestamp (Date & Time)</th>
                <th className="py-3 px-4">Actor (User / Email)</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Target Entity</th>
                <th className="py-3 px-4">Activity Description</th>
                <th className="py-3 px-4">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {paginatedLogs.map((log) => (
                <tr 
                  key={log.id} 
                  className="hover:bg-muted/30 transition-colors"
                >
                  {/* Timestamp with AM/PM */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="font-bold text-foreground">
                        {formatDisplayDate(log.timestamp)}
                      </span>
                      <span className="text-[10px] text-muted-foreground flex items-center gap-1 font-mono">
                        <Clock size={10} /> {formatDisplayTime(log.timestamp)}
                      </span>
                    </div>
                  </td>

                  {/* Actor / User */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center font-black text-[11px] text-foreground shrink-0 border border-border">
                        {(log.user_name || 'U').slice(0, 1).toUpperCase()}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-bold text-foreground truncate max-w-[150px]">
                          {log.user_name}
                        </span>
                        <span className="text-[10px] text-muted-foreground truncate max-w-[150px] font-mono">
                          {log.user_email}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Role */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border tracking-wider uppercase ${getRoleBadge(log.user_role)}`}>
                      {log.user_role || 'SYSTEM'}
                    </span>
                  </td>

                  {/* Action */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-black border uppercase tracking-wider ${getActionBadge(log.action)}`}>
                      {log.action}
                    </span>
                  </td>

                  {/* Target Entity */}
                  <td className="py-3 px-4 whitespace-nowrap font-bold text-foreground">
                    <span className="px-2 py-0.5 rounded-md bg-muted/60 text-foreground text-[10px] font-semibold border border-border">
                      {log.entity_type}
                    </span>
                  </td>

                  {/* Activity Description */}
                  <td className="py-3 px-4 text-foreground font-medium max-w-xs sm:max-w-md">
                    <span className="line-clamp-2 leading-relaxed">
                      {log.description}
                    </span>
                  </td>

                  {/* IP Address */}
                  <td className="py-3 px-4 whitespace-nowrap font-mono text-[10px] text-muted-foreground">
                    {log.ip_address || '127.0.0.1'}
                  </td>
                </tr>
              ))}

              {paginatedLogs.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground space-y-2">
                    <ShieldCheck size={28} className="mx-auto opacity-30 text-muted-foreground" />
                    <p className="font-bold text-foreground text-sm">No Audit Logs Found</p>
                    <p className="text-xs">No records matched your search query or filter criteria.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* ── PAGINATION BAR ── */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between p-3.5 px-4 border-t border-border bg-muted/20 text-xs">
            <span className="text-muted-foreground">
              Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong> ({filteredLogs.length} logs total)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 rounded-lg border border-border bg-background hover:bg-muted disabled:opacity-40 font-semibold cursor-pointer"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1.5 rounded-lg border border-border bg-background hover:bg-muted disabled:opacity-40 font-semibold cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
};

export default AuditLogsTab;

