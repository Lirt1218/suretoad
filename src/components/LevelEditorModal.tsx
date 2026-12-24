import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Save,
  Trash2,
  Undo2,
  Redo2,
  Download,
  Upload,
  Plus,
  Copy,
  X,
  Grid,
  MousePointer2,
  AlertTriangle,
  CheckCircle2,
  FolderOpen,
} from 'lucide-react';
import { MusicTrack } from '../game/audio';
import {
  cloneStageToCustomLevel,
  createBlankCustomLevel,
  CustomLevelRecord,
  customLevelToStage,
  deleteCustomLevel,
  loadCustomLevels,
  upsertCustomLevel,
} from '../game/customLevels';
import { ELEMENT_CATALOG, serializeRoom, validateRoom } from '../game/elementRegistry';
import { STAGE_PREVIEW_IMAGES, STAGES } from '../game/levels';
import {
  BiomeId,
  BossConfig,
  EnemyType,
  LevelElement,
  MarioBlock,
  Platform,
  StageConfig,
  StageGenre,
} from '../game/types';

interface LevelEditorModalProps {
  initialRecord?: CustomLevelRecord | null;
  onClose: () => void;
  onTestPlay: (stage: StageConfig, record: CustomLevelRecord) => void;
}

const CATEGORIES: { id: string; label: string }[] = [
  { id: 'terrain', label: '地形' },
  { id: 'hazard', label: '陷阱' },
  { id: 'enemy', label: '敌首' },
  { id: 'puzzle', label: '机关' },
  { id: 'item', label: '道具' },
  { id: 'goal', label: '终点' },
];

const BIOMES: { id: BiomeId; label: string; img: string; tint: string }[] = [
  { id: 'twilight', label: '暮影残垣', img: STAGE_PREVIEW_IMAGES.twilight, tint: '#0e111d' },
  { id: 'cavern', label: '幽窟矿道', img: STAGE_PREVIEW_IMAGES.cavern, tint: '#0b0e18' },
  { id: 'sanctum', label: '曜钟圣殿', img: STAGE_PREVIEW_IMAGES.sanctum, tint: '#15101b' },
  { id: 'frost', label: '凛霜高地', img: STAGE_PREVIEW_IMAGES.frost, tint: '#101829' },
  { id: 'volcano', label: '熔核裂谷', img: STAGE_PREVIEW_IMAGES.volcano, tint: '#1c0c0a' },
  { id: 'temple', label: '风蚀神庙', img: STAGE_PREVIEW_IMAGES.temple, tint: '#14261f' },
  { id: 'temple_crypt', label: '神庙地穴', img: STAGE_PREVIEW_IMAGES.temple, tint: '#0e0f1d' },
  { id: 'meadow', label: '晴空菌野', img: STAGE_PREVIEW_IMAGES.meadow, tint: '#5c94fc' },
  { id: 'underground', label: '地底管道', img: STAGE_PREVIEW_IMAGES.underground, tint: '#040814' },
  { id: 'treetop', label: '云海树冠', img: STAGE_PREVIEW_IMAGES.treetop, tint: '#5c94fc' },
  { id: 'castle', label: '熔岩城堡', img: STAGE_PREVIEW_IMAGES.castle, tint: '#090608' },
];

const MUSIC_LIST: { id: MusicTrack; label: string }[] = [
  { id: 'twilight', label: '暮影古调' },
  { id: 'cavern', label: '幽窟探秘' },
  { id: 'sanctum', label: '曜钟庄严' },
  { id: 'frost', label: '霜原清辉' },
  { id: 'volcano', label: '熔火狂涛' },
  { id: 'temple', label: '神庙律动' },
  { id: 'temple_crypt', label: '地穴低吟' },
  { id: 'meadow', label: '晴空跃曲' },
  { id: 'underground', label: '地底节奏' },
  { id: 'treetop', label: '树冠轻风' },
  { id: 'castle', label: '城堡暗流' },
  { id: 'boss', label: '首领决战' },
  { id: 'versus', label: '竞技场战歌' },
];

const ENEMY_TYPES: EnemyType[] = [
  'sentinel', 'archer', 'charger', 'wisp', 'frost_golem', 'magma_imp',
  'octorok', 'slime', 'mini_slime', 'wizzrobe',
  'goomba', 'koopa', 'red_koopa', 'paratroopa', 'piranha',
];

function getElementBounds(el: LevelElement): { x: number; y: number; w: number; h: number } {
  const cat = ELEMENT_CATALOG[el.kind];
  if (el.kind === 'flagpole') return { x: el.x - 6, y: el.topY, w: 12, h: Math.max(24, el.groundY - el.topY) };
  if ('w' in el && 'h' in el) return { x: el.x, y: el.y, w: Math.max(8, el.w), h: Math.max(8, el.h) };
  return { x: el.x, y: el.y, w: cat.defaultW, h: cat.defaultH };
}

function getElementColor(kind: LevelElement['kind']): string {
  switch (kind) {
    case 'platform': return '#64748b';
    case 'block': return '#eab308';
    case 'pipe': return '#22c55e';
    case 'hazard': return '#ef4444';
    case 'enemy': return '#f97316';
    case 'boss': return '#dc2626';
    case 'prop': return '#a16207';
    case 'door': return '#a855f7';
    case 'wall': return '#78716c';
    case 'pushBlock': return '#0ea5e9';
    case 'plate': return '#38bdf8';
    case 'gate': return '#6366f1';
    case 'crystalToggle': return '#ec4899';
    case 'lever': return '#14b8a6';
    case 'checkpoint': return '#f59e0b';
    case 'seal': return '#fcd34d';
    case 'pickup': return '#10b981';
    case 'flagpole': return '#fde047';
    case 'axe': return '#fb7185';
    case 'npc': return '#34d399';
    case 'goal': return '#2dd4bf';
  }
}

function createDefaultElement(kind: LevelElement['kind'], x: number, y: number): LevelElement {
  const id = `${kind}_${Date.now().toString(36).slice(-5)}_${Math.floor(Math.random() * 999)}`;
  switch (kind) {
    case 'platform':
      return { id, kind: 'platform', x, y, w: 80, h: 16, platformKind: 'solid', style: 'stone' };
    case 'block':
      return { id, kind: 'block', x, y, w: 16, h: 16, blockKind: 'question', contents: 'coin' };
    case 'pipe':
      return { id, kind: 'pipe', x, y, w: 32, h: 48, style: 'green', hasPiranha: false };
    case 'hazard':
      return { id, kind: 'hazard', x, y, w: 48, h: 12, hazardKind: 'spike' };
    case 'enemy':
      return { id, kind: 'enemy', x, y, enemyType: 'goomba', patrolMin: x - 64, patrolMax: x + 64 };
    case 'boss':
      return {
        id,
        kind: 'boss',
        x,
        y,
        boss: {
          id: 'sovereign',
          name: '烬渊王座·索伦',
          title: '灰烬之主',
          x,
          y,
          maxHp: 680,
          arenaMinX: Math.max(20, x - 200),
          arenaMaxX: x + 200,
          phases: 3,
        },
      };
    case 'prop':
      return { id, kind: 'prop', x, y, w: 20, h: 20, propType: 'crate', hp: 30, coins: 16 };
    case 'door':
      return { id, kind: 'door', x, y, w: 28, h: 46, targetRoom: 'main', targetX: 48, targetY: 196, label: '房门', style: 'arch' };
    case 'wall':
      return { id, kind: 'wall', x, y, w: 24, h: 64 };
    case 'pushBlock':
      return { id, kind: 'pushBlock', x, y, w: 24, h: 24, minX: Math.max(0, x - 120), maxX: x + 120 };
    case 'plate':
      return { id, kind: 'plate', x, y, w: 28, h: 6, gateId: 'gate_1' };
    case 'gate':
      return { id, kind: 'gate', x, y, w: 16, h: 68, gateKind: 'plate', open: false };
    case 'crystalToggle':
      return { id, kind: 'crystalToggle', x, y, color: 'red' };
    case 'lever':
      return { id, kind: 'lever', x, y, gateId: 'gate_1', label: '拉杆' };
    case 'checkpoint':
      return { id, kind: 'checkpoint', x, y, label: '篝火' };
    case 'seal':
      return { id, kind: 'seal', x, y };
    case 'pickup':
      return { id, kind: 'pickup', x, y, pickupKind: 'heartContainer', value: 1 };
    case 'flagpole':
      return { id, kind: 'flagpole', x, y: 72, groundY: 232, topY: 72, castleX: x + 64 };
    case 'axe':
      return { id, kind: 'axe', x, y, w: 16, h: 16, bridgePrefix: 'bridge' };
    case 'npc':
      return { id, kind: 'npc', x, y, npcKind: 'toad', message: '恭喜抵达终点！' };
    case 'goal':
      return { id, kind: 'goal', x, y, w: 32, h: 48, style: 'portal', label: '终点', active: true };
  }
}

export const LevelEditorModal: React.FC<LevelEditorModalProps> = ({
  initialRecord,
  onClose,
  onTestPlay,
}) => {
  const [savedList, setSavedList] = useState<CustomLevelRecord[]>(() => loadCustomLevels());
  const [record, setRecord] = useState<CustomLevelRecord>(() => initialRecord ?? createBlankCustomLevel('我的自制关卡'));
  const [history, setHistory] = useState<CustomLevelRecord[]>([]);
  const [future, setFuture] = useState<CustomLevelRecord[]>([]);

  const [category, setCategory] = useState<string>('terrain');
  const [tool, setTool] = useState<'select' | LevelElement['kind']>('select');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gridSnap, setGridSnap] = useState(true);
  const [zoom, setZoom] = useState(1.5);
  const [toast, setToast] = useState<string | null>(null);
  const [showJsonModal, setShowJsonModal] = useState<'export' | 'import' | null>(null);
  const [jsonText, setJsonText] = useState('');
  const [showLibrary, setShowLibrary] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{
    mode: 'move' | 'resize' | 'spawn';
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2200);
  };

  const pushChange = (next: CustomLevelRecord) => {
    setHistory((h) => [...h.slice(-24), record]);
    setFuture([]);
    setRecord(next);
  };

  const undo = () => {
    if (!history.length) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [record, ...f.slice(0, 24)]);
    setRecord(prev);
  };

  const redo = () => {
    if (!future.length) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, record]);
    setRecord(next);
  };

  const snap = (v: number) => (gridSnap ? Math.round(v / 8) * 8 : Math.round(v));

  const selected = useMemo(
    () => record.room.elements.find((el) => el.id === selectedId) ?? null,
    [record.room.elements, selectedId]
  );

  const validation = useMemo(() => validateRoom(record.room), [record.room]);

  const updateSelected = (patch: Partial<LevelElement>) => {
    if (!selectedId) return;
    const nextElements = record.room.elements.map((el) =>
      el.id === selectedId ? ({ ...el, ...patch } as LevelElement) : el
    );
    pushChange({ ...record, room: { ...record.room, elements: nextElements } });
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    pushChange({
      ...record,
      room: { ...record.room, elements: record.room.elements.filter((el) => el.id !== selectedId) },
    });
    setSelectedId(null);
  };

  const duplicateSelected = () => {
    if (!selected) return;
    const copy: LevelElement = JSON.parse(JSON.stringify(selected));
    copy.id = `${copy.kind}_${Date.now().toString(36).slice(-5)}_${Math.floor(Math.random() * 99)}`;
    copy.x += 16;
    if (copy.kind === 'flagpole') copy.castleX += 16;
    pushChange({ ...record, room: { ...record.room, elements: [...record.room.elements, copy] } });
    setSelectedId(copy.id);
  };

  const handleSave = () => {
    const updated = upsertCustomLevel(record);
    setSavedList(updated);
    flash('已保存到本地存档');
  };

  const handleTest = () => {
    const updated = upsertCustomLevel(record);
    setSavedList(updated);
    onTestPlay(customLevelToStage(record), record);
  };

  // Draw live editor preview canvas
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const W = record.room.width;
    const H = record.room.height;
    cv.width = Math.round(W * zoom);
    cv.height = Math.round(H * zoom);

    ctx.save();
    ctx.scale(zoom, zoom);

    // Background tint
    ctx.fillStyle = record.room.rules.bgTint || '#0e111d';
    ctx.fillRect(0, 0, W, H);

    // Subtle 16px tile grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1 / zoom;
    for (let x = 0; x <= W; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Standard ground reference line Y=232
    ctx.strokeStyle = 'rgba(245, 190, 88, 0.25)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, 232);
    ctx.lineTo(W, 232);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw all elements
    for (const el of record.room.elements) {
      const b = getElementBounds(el);
      const col = getElementColor(el.kind);
      const isSel = el.id === selectedId;

      ctx.fillStyle = `${col}55`;
      ctx.strokeStyle = isSel ? '#fde047' : col;
      ctx.lineWidth = (isSel ? 2 : 1) / zoom;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeRect(b.x, b.y, b.w, b.h);

      // Tiny crisp label inside box
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 6px monospace';
      ctx.textBaseline = 'top';
      const label =
        el.kind === 'enemy' ? el.enemyType :
        el.kind === 'boss' ? el.boss.id :
        el.kind === 'block' ? (el.blockKind === 'question' ? '?' : el.blockKind) :
        el.kind === 'goal' ? 'GOAL' :
        el.kind;
      ctx.fillText(label.slice(0, 8), b.x + 2, b.y + 2);

      // Resize handle on bottom-right for selected resizable element
      if (isSel && 'w' in el && 'h' in el) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(b.x + b.w - 4, b.y + b.h - 4, 6, 6);
      }
    }

    // Spawn point marker
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5 / zoom;
    ctx.fillRect(record.spawnX, record.spawnY, 14, 28);
    ctx.strokeRect(record.spawnX, record.spawnY, 14, 28);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 6px monospace';
    ctx.fillText('SP', record.spawnX + 2, record.spawnY + 2);

    ctx.restore();
  }, [record, selectedId, zoom]);

  const getWorldPos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      wx: (e.clientX - rect.left) / zoom,
      wy: (e.clientY - rect.top) / zoom,
    };
  };

  const handleCanvasDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { wx, wy } = getWorldPos(e);
    if (tool !== 'select') {
      const el = createDefaultElement(tool, snap(wx), snap(wy));
      pushChange({ ...record, room: { ...record.room, elements: [...record.room.elements, el] } });
      setSelectedId(el.id);
      return;
    }

    // Check spawn marker drag
    if (wx >= record.spawnX && wx <= record.spawnX + 14 && wy >= record.spawnY && wy <= record.spawnY + 28) {
      dragRef.current = {
        mode: 'spawn',
        id: '__spawn__',
        startX: wx,
        startY: wy,
        origX: record.spawnX,
        origY: record.spawnY,
        origW: 14,
        origH: 28,
      };
      setSelectedId(null);
      return;
    }

    // Check selected resize handle first
    if (selected && 'w' in selected && 'h' in selected) {
      const b = getElementBounds(selected);
      if (wx >= b.x + b.w - 6 && wx <= b.x + b.w + 6 && wy >= b.y + b.h - 6 && wy <= b.y + b.h + 6) {
        dragRef.current = {
          mode: 'resize',
          id: selected.id,
          startX: wx,
          startY: wy,
          origX: b.x,
          origY: b.y,
          origW: b.w,
          origH: b.h,
        };
        return;
      }
    }

    // Hit-test topmost element
    for (let i = record.room.elements.length - 1; i >= 0; i--) {
      const el = record.room.elements[i];
      const b = getElementBounds(el);
      if (wx >= b.x && wx <= b.x + b.w && wy >= b.y && wy <= b.y + b.h) {
        setSelectedId(el.id);
        dragRef.current = {
          mode: 'move',
          id: el.id,
          startX: wx,
          startY: wy,
          origX: el.x,
          origY: el.y,
          origW: b.w,
          origH: b.h,
        };
        return;
      }
    }
    setSelectedId(null);
  };

  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const { wx, wy } = getWorldPos(e);
    const dx = wx - drag.startX;
    const dy = wy - drag.startY;
    if (drag.mode === 'spawn') {
      setRecord((r) => ({ ...r, spawnX: Math.max(0, snap(drag.origX + dx)), spawnY: Math.max(0, snap(drag.origY + dy)) }));
      return;
    }
    setRecord((r) => ({
      ...r,
      room: {
        ...r.room,
        elements: r.room.elements.map((el) => {
          if (el.id !== drag.id) return el;
          if (drag.mode === 'move') {
            const nx = snap(drag.origX + dx);
            const ny = snap(drag.origY + dy);
            if (el.kind === 'enemy') {
              const span = ((el.patrolMax ?? el.x + 60) - (el.patrolMin ?? el.x - 60)) / 2;
              return { ...el, x: nx, y: ny, patrolMin: nx - span, patrolMax: nx + span };
            }
            if (el.kind === 'boss') {
              return { ...el, x: nx, y: ny, boss: { ...el.boss, x: nx, y: ny } };
            }
            return { ...el, x: nx, y: ny };
          }
          if ('w' in el && 'h' in el) {
            return {
              ...el,
              w: Math.max(8, snap(drag.origW + dx)),
              h: Math.max(8, snap(drag.origH + dy)),
            } as LevelElement;
          }
          return el;
        }),
      },
    }));
  };

  const handleCanvasUp = () => {
    dragRef.current = null;
  };

  const paletteItems = useMemo(
    () => Object.values(ELEMENT_CATALOG).filter((e) => e.category === category),
    [category]
  );

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0c0f18] text-slate-100">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#121624] px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-amber-300">关卡编辑器</span>
          <input
            value={record.name}
            onChange={(e) => setRecord({ ...record, name: e.target.value, room: { ...record.room, name: e.target.value } })}
            className="w-36 rounded border border-white/15 bg-black/40 px-2 py-1 text-xs text-white outline-none focus:border-amber-400"
          />
          <button
            onClick={() => setShowLibrary((v) => !v)}
            className="flex items-center gap-1 rounded border border-white/15 bg-white/5 px-2.5 py-1 text-xs hover:bg-white/10"
          >
            <FolderOpen className="h-3.5 w-3.5" /> 关卡库/模板
          </button>
          <button
            onClick={() => {
              const blank = createBlankCustomLevel('新建关卡');
              setRecord(blank);
              setSelectedId(null);
              flash('已新建空白关卡');
            }}
            className="flex items-center gap-1 rounded border border-white/15 bg-white/5 px-2.5 py-1 text-xs hover:bg-white/10"
          >
            <Plus className="h-3.5 w-3.5" /> 新建
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button onClick={undo} disabled={!history.length} className="rounded border border-white/10 p-1.5 disabled:opacity-35 hover:bg-white/10" title="撤销">
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button onClick={redo} disabled={!future.length} className="rounded border border-white/10 p-1.5 disabled:opacity-35 hover:bg-white/10" title="重做">
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setGridSnap((v) => !v)}
            className={`flex items-center gap-1 rounded border px-2 py-1 text-xs ${gridSnap ? 'border-amber-400/60 bg-amber-500/15 text-amber-200' : 'border-white/10 text-slate-400'}`}
          >
            <Grid className="h-3.5 w-3.5" /> 吸附
          </button>
          <select
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="rounded border border-white/15 bg-black/40 px-1.5 py-1 text-xs"
          >
            <option value={1}>1x</option>
            <option value={1.5}>1.5x</option>
            <option value={2}>2x</option>
          </select>
          <button
            onClick={() => {
              setJsonText(serializeRoom(record.room));
              setShowJsonModal('export');
            }}
            className="flex items-center gap-1 rounded border border-white/15 bg-white/5 px-2 py-1 text-xs hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5" /> 导出
          </button>
          <button
            onClick={() => {
              setJsonText('');
              setShowJsonModal('import');
            }}
            className="flex items-center gap-1 rounded border border-white/15 bg-white/5 px-2 py-1 text-xs hover:bg-white/10"
          >
            <Upload className="h-3.5 w-3.5" /> 导入
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-1 rounded border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
          >
            <Save className="h-3.5 w-3.5" /> 保存
          </button>
          <button
            onClick={handleTest}
            className="flex items-center gap-1 rounded bg-amber-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            <Play className="h-3.5 w-3.5" /> 试玩关卡
          </button>
          <button onClick={onClose} className="rounded p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Palette */}
        <div className="flex w-52 shrink-0 flex-col border-r border-white/10 bg-[#101420] p-2.5">
          <button
            onClick={() => setTool('select')}
            className={`mb-2 flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs font-bold ${
              tool === 'select' ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-white/10 bg-white/5 text-slate-300'
            }`}
          >
            <MousePointer2 className="h-3.5 w-3.5" /> 选择 / 拖拽 / 缩放
          </button>

          <div className="mb-2 grid grid-cols-3 gap-1">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setCategory(c.id)}
                className={`rounded py-1 text-[11px] font-semibold ${
                  category === c.id ? 'bg-amber-500/25 text-amber-200' : 'bg-white/5 text-slate-400 hover:text-slate-200'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
            {paletteItems.map((item) => (
              <button
                key={item.kind}
                onClick={() => setTool(item.kind)}
                className={`w-full rounded-md border p-2 text-left transition ${
                  tool === item.kind
                    ? 'border-amber-400 bg-amber-500/15'
                    : 'border-white/10 bg-white/5 hover:border-white/25'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: getElementColor(item.kind) }} />
                  {item.label}
                </div>
                <div className="mt-0.5 text-[10px] leading-tight text-slate-400">{item.description}</div>
              </button>
            ))}
          </div>

          {/* Live validation badge */}
          <div className={`mt-2 flex items-center gap-1.5 rounded border px-2 py-1.5 text-[10px] ${
            validation.ok ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
          }`}>
            {validation.ok ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <AlertTriangle className="h-3.5 w-3.5 shrink-0" />}
            <span className="truncate">{validation.ok ? `元素 ${record.room.elements.length} 个 · 校验通过` : validation.errors[0]}</span>
          </div>
        </div>

        {/* Center Canvas Viewport */}
        <div className="relative flex-1 overflow-auto bg-[#080a11] p-4">
          <canvas
            ref={canvasRef}
            onMouseDown={handleCanvasDown}
            onMouseMove={handleCanvasMove}
            onMouseUp={handleCanvasUp}
            onMouseLeave={handleCanvasUp}
            className="cursor-crosshair rounded border border-white/15 shadow-2xl"
          />
          {toast && (
            <div className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 rounded-full border border-amber-400/50 bg-black/85 px-4 py-1.5 text-xs font-bold text-amber-200 shadow-lg">
              {toast}
            </div>
          )}
        </div>

        {/* Right Inspector */}
        <div className="w-72 shrink-0 overflow-y-auto border-l border-white/10 bg-[#101420] p-3 text-xs">
          {!selected ? (
            <div className="space-y-3">
              <div className="border-b border-white/10 pb-2 text-sm font-bold text-amber-200">关卡全局设置</div>

              <label className="block">
                <span className="text-slate-400">副标题</span>
                <input
                  value={record.subtitle}
                  onChange={(e) => setRecord({ ...record, subtitle: e.target.value })}
                  className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className="text-slate-400">宽度</span>
                  <input
                    type="number"
                    value={record.room.width}
                    onChange={(e) => setRecord({ ...record, room: { ...record.room, width: Math.max(320, Number(e.target.value) || 640) } })}
                    className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1"
                  />
                </label>
                <label>
                  <span className="text-slate-400">高度</span>
                  <input
                    type="number"
                    value={record.room.height}
                    onChange={(e) => setRecord({ ...record, room: { ...record.room, height: Math.max(240, Number(e.target.value) || 270) } })}
                    className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className="text-slate-400">出生 X</span>
                  <input
                    type="number"
                    value={record.spawnX}
                    onChange={(e) => setRecord({ ...record, spawnX: Number(e.target.value) || 0 })}
                    className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1"
                  />
                </label>
                <label>
                  <span className="text-slate-400">出生 Y</span>
                  <input
                    type="number"
                    value={record.spawnY}
                    onChange={(e) => setRecord({ ...record, spawnY: Number(e.target.value) || 0 })}
                    className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-slate-400">玩法类型</span>
                <select
                  value={record.genre}
                  onChange={(e) => setRecord({ ...record, genre: e.target.value as StageGenre })}
                  className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1"
                >
                  <option value="souls">魂系动作</option>
                  <option value="dungeon">神庙解谜</option>
                  <option value="mario">经典跳台</option>
                </select>
              </label>

              <label className="block">
                <span className="text-slate-400">场景生物群落</span>
                <select
                  value={record.room.rules.biome}
                  onChange={(e) => {
                    const b = BIOMES.find((x) => x.id === e.target.value);
                    if (!b) return;
                    setRecord({
                      ...record,
                      room: {
                        ...record.room,
                        rules: { ...record.room.rules, biome: b.id, bgTint: b.tint, previewImage: b.img },
                      },
                    });
                  }}
                  className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1"
                >
                  {BIOMES.map((b) => (
                    <option key={b.id} value={b.id}>{b.label}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-slate-400">背景音乐</span>
                <select
                  value={record.room.rules.music ?? 'twilight'}
                  onChange={(e) => setRecord({ ...record, room: { ...record.room, rules: { ...record.room.rules, music: e.target.value as MusicTrack } } })}
                  className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1"
                >
                  {MUSIC_LIST.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </label>

              <div className="rounded border border-white/10 bg-white/5 p-2 text-[11px] text-slate-400">
                点击画布中的元素可编辑其所有变量与尺寸；拖曳蓝色 SP 框可移动玩家出生点。所有关卡均保留完整二段跳、蹬墙跳与下劈操作。
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-sm font-bold text-amber-200">{ELEMENT_CATALOG[selected.kind].label}</span>
                <div className="flex gap-1">
                  <button onClick={duplicateSelected} className="rounded border border-white/15 p-1 hover:bg-white/10" title="复制"><Copy className="h-3.5 w-3.5" /></button>
                  <button onClick={deleteSelected} className="rounded border border-rose-500/40 p-1 text-rose-300 hover:bg-rose-500/20" title="删除"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>

              <label className="block">
                <span className="text-slate-400">ID</span>
                <input
                  value={selected.id}
                  onChange={(e) => {
                    const nid = e.target.value.trim();
                    if (!nid) return;
                    updateSelected({ id: nid });
                    setSelectedId(nid);
                  }}
                  className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1 font-mono"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className="text-slate-400">X</span>
                  <input type="number" value={selected.x} onChange={(e) => updateSelected({ x: Number(e.target.value) || 0 })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1" />
                </label>
                <label>
                  <span className="text-slate-400">Y</span>
                  <input type="number" value={selected.y} onChange={(e) => updateSelected({ y: Number(e.target.value) || 0 })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1" />
                </label>
              </div>

              {'w' in selected && 'h' in selected && (
                <div className="grid grid-cols-2 gap-2">
                  <label>
                    <span className="text-slate-400">宽 W</span>
                    <input type="number" value={selected.w} onChange={(e) => updateSelected({ w: Math.max(8, Number(e.target.value) || 16) } as Partial<LevelElement>)} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1" />
                  </label>
                  <label>
                    <span className="text-slate-400">高 H</span>
                    <input type="number" value={selected.h} onChange={(e) => updateSelected({ h: Math.max(8, Number(e.target.value) || 16) } as Partial<LevelElement>)} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1" />
                  </label>
                </div>
              )}

              {/* Element-specific property controls */}
              {selected.kind === 'platform' && (
                <>
                  <label className="block">
                    <span className="text-slate-400">平台类型</span>
                    <select value={selected.platformKind} onChange={(e) => updateSelected({ platformKind: e.target.value as Platform['kind'] })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1">
                      <option value="solid">实体地面</option>
                      <option value="oneway">单向平台</option>
                      <option value="moving">移动平台</option>
                      <option value="bridge">吊桥</option>
                      <option value="canopy">树冠平台</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-slate-400">外观材质</span>
                    <select value={selected.style ?? 'stone'} onChange={(e) => updateSelected({ style: e.target.value as Platform['style'] })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1">
                      <option value="stone">石砖</option>
                      <option value="wood">木质平台</option>
                      <option value="greenCap">绿冠蘑菇</option>
                      <option value="redCap">红冠蘑菇</option>
                      <option value="tanCap">棕冠蘑菇</option>
                      <option value="castleBridge">城堡吊桥</option>
                      <option value="lift">升降台</option>
                    </select>
                  </label>
                  {selected.platformKind === 'moving' && (
                    <div className="grid grid-cols-3 gap-1.5">
                      <label>
                        <span className="text-slate-400">轴</span>
                        <select value={selected.moveAxis ?? 'x'} onChange={(e) => updateSelected({ moveAxis: e.target.value as 'x' | 'y' })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-1 py-1">
                          <option value="x">X</option>
                          <option value="y">Y</option>
                        </select>
                      </label>
                      <label>
                        <span className="text-slate-400">幅度</span>
                        <input type="number" value={selected.moveRange ?? 48} onChange={(e) => updateSelected({ moveRange: Number(e.target.value) || 48 })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-1 py-1" />
                      </label>
                      <label>
                        <span className="text-slate-400">速度</span>
                        <input type="number" step="0.2" value={selected.moveSpeed ?? 1.5} onChange={(e) => updateSelected({ moveSpeed: Number(e.target.value) || 1.5 })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-1 py-1" />
                      </label>
                    </div>
                  )}
                </>
              )}

              {selected.kind === 'enemy' && (
                <>
                  <label className="block">
                    <span className="text-slate-400">敌人种类</span>
                    <select value={selected.enemyType} onChange={(e) => updateSelected({ enemyType: e.target.value as EnemyType })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1">
                      {ENEMY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label>
                      <span className="text-slate-400">巡逻左界</span>
                      <input type="number" value={selected.patrolMin ?? selected.x - 60} onChange={(e) => updateSelected({ patrolMin: Number(e.target.value) || 0 })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1" />
                    </label>
                    <label>
                      <span className="text-slate-400">巡逻右界</span>
                      <input type="number" value={selected.patrolMax ?? selected.x + 60} onChange={(e) => updateSelected({ patrolMax: Number(e.target.value) || 120 })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1" />
                    </label>
                  </div>
                </>
              )}

              {selected.kind === 'boss' && (
                <>
                  <label className="block">
                    <span className="text-slate-400">首领类型</span>
                    <select value={selected.boss.id} onChange={(e) => updateSelected({ boss: { ...selected.boss, id: e.target.value as BossConfig['id'] } })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1">
                      <option value="sovereign">索伦 (3阶段)</option>
                      <option value="eyegolem">风眼巨像 (2阶段)</option>
                      <option value="bowser">酷霸姬 (2阶段)</option>
                    </select>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label>
                      <span className="text-slate-400">生命 HP</span>
                      <input type="number" value={selected.boss.maxHp} onChange={(e) => updateSelected({ boss: { ...selected.boss, maxHp: Math.max(100, Number(e.target.value) || 500) } })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1" />
                    </label>
                    <label>
                      <span className="text-slate-400">阶段数</span>
                      <input type="number" min={1} max={3} value={selected.boss.phases} onChange={(e) => updateSelected({ boss: { ...selected.boss, phases: Math.max(1, Math.min(3, Number(e.target.value) || 2)) } })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1" />
                    </label>
                  </div>
                </>
              )}

              {selected.kind === 'block' && (
                <>
                  <label className="block">
                    <span className="text-slate-400">方砖类型</span>
                    <select value={selected.blockKind} onChange={(e) => updateSelected({ blockKind: e.target.value as MarioBlock['kind'] })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1">
                      <option value="question">问号砖</option>
                      <option value="brick">普通砖</option>
                      <option value="hidden">隐藏砖</option>
                      <option value="used">已顶砖</option>
                      <option value="stair">阶梯砖</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-slate-400">内容物</span>
                    <select value={selected.contents ?? 'coin'} onChange={(e) => updateSelected({ contents: e.target.value as MarioBlock['contents'] })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1">
                      <option value="coin">金币</option>
                      <option value="mushroom">蘑菇 / 火花</option>
                      <option value="oneup">1UP 绿菇</option>
                      <option value="star">无敌星</option>
                      <option value="multicoin">连击金币</option>
                    </select>
                  </label>
                </>
              )}

              {selected.kind === 'hazard' && (
                <label className="block">
                  <span className="text-slate-400">陷阱类型</span>
                  <select value={selected.hazardKind} onChange={(e) => updateSelected({ hazardKind: e.target.value as 'spike' | 'lava' | 'firebar' })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1">
                    <option value="spike">地刺</option>
                    <option value="lava">熔岩</option>
                    <option value="firebar">旋转火球棒</option>
                  </select>
                </label>
              )}

              {selected.kind === 'goal' && (
                <>
                  <label className="block">
                    <span className="text-slate-400">终点样式</span>
                    <select value={selected.style} onChange={(e) => updateSelected({ style: e.target.value as 'portal' | 'castleDoor' | 'exitPipe' | 'toadChamber' })} className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1">
                      <option value="portal">传送门</option>
                      <option value="castleDoor">城堡大门</option>
                      <option value="exitPipe">终点水管</option>
                      <option value="toadChamber">侍从密室</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={selected.active ?? true} onChange={(e) => updateSelected({ active: e.target.checked })} />
                    <span>默认激活</span>
                  </label>
                </>
              )}

              {/* Generic JSON tweak for advanced variables */}
              <div className="pt-2">
                <span className="text-[11px] text-slate-400">全部字段 JSON (高级编辑)</span>
                <textarea
                  key={selected.id}
                  defaultValue={JSON.stringify(selected, null, 2)}
                  onBlur={(e) => {
                    try {
                      const parsed = JSON.parse(e.target.value) as LevelElement;
                      if (parsed && parsed.id && parsed.kind === selected.kind) {
                        updateSelected(parsed);
                        setSelectedId(parsed.id);
                      }
                    } catch {
                      flash('JSON 格式无效');
                    }
                  }}
                  className="mt-1 h-32 w-full rounded border border-white/15 bg-black/50 p-1.5 font-mono text-[10px] text-slate-200 outline-none focus:border-amber-400"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Library / Templates Drawer */}
      {showLibrary && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-amber-300/30 bg-[#121624] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-amber-200">关卡库 &amp; 内置模板</h3>
              <button onClick={() => setShowLibrary(false)} className="text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
            </div>
            <div className="mb-4">
              <div className="mb-2 text-xs text-slate-400">从内置 6 大关卡复制为模板</div>
              <div className="grid grid-cols-3 gap-2">
                {STAGES.map((st) => (
                  <button
                    key={st.id}
                    onClick={() => {
                      const cloned = cloneStageToCustomLevel(st);
                      setRecord(cloned);
                      setSelectedId(null);
                      setShowLibrary(false);
                      flash(`已载入模板：${st.name}`);
                    }}
                    className="rounded border border-white/15 bg-white/5 p-2 text-left text-xs hover:border-amber-400/60"
                  >
                    <div className="font-bold text-amber-100">{st.name}</div>
                    <div className="text-[10px] text-slate-400">{st.subtitle}</div>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 text-xs text-slate-400">已保存的自制关卡 ({savedList.length})</div>
              <div className="max-h-48 space-y-1.5 overflow-y-auto">
                {savedList.length === 0 && <div className="py-4 text-center text-xs text-slate-500">暂无保存的自制关卡</div>}
                {savedList.map((item) => (
                  <div key={item.id} className="flex items-center justify-between rounded border border-white/10 bg-white/5 px-3 py-2 text-xs">
                    <div>
                      <div className="font-bold text-white">{item.name}</div>
                      <div className="text-[10px] text-slate-400">元素 {item.room.elements.length} · 宽 {item.room.width}px</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => {
                          setRecord(item);
                          setSelectedId(null);
                          setShowLibrary(false);
                          flash(`已载入：${item.name}`);
                        }}
                        className="rounded bg-amber-500/20 px-2.5 py-1 text-amber-200 hover:bg-amber-500/30"
                      >
                        编辑
                      </button>
                      <button
                        onClick={() => setSavedList(deleteCustomLevel(item.id))}
                        className="rounded bg-rose-500/20 px-2 py-1 text-rose-300 hover:bg-rose-500/30"
                      >
                        删除
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* JSON Import / Export Modal */}
      {showJsonModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-xl rounded-xl border border-white/15 bg-[#121624] p-4 shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold text-amber-200">{showJsonModal === 'export' ? '导出关卡 JSON' : '导入关卡 JSON'}</h3>
              <button onClick={() => setShowJsonModal(null)} className="text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
            </div>
            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              readOnly={showJsonModal === 'export'}
              className="h-72 w-full rounded border border-white/15 bg-black/50 p-2 font-mono text-[11px] text-slate-200 outline-none"
            />
            <div className="mt-3 flex justify-end gap-2">
              {showJsonModal === 'export' ? (
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(jsonText).catch(() => {});
                    flash('已复制到剪贴板');
                  }}
                  className="rounded bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                >
                  复制 JSON
                </button>
              ) : (
                <button
                  onClick={() => {
                    try {
                      const room = JSON.parse(jsonText);
                      const v = validateRoom(room);
                      if (!v.ok) {
                        flash(v.errors[0]);
                        return;
                      }
                      pushChange({ ...record, name: room.name || record.name, room });
                      setShowJsonModal(null);
                      flash('已导入关卡 JSON');
                    } catch {
                      flash('JSON 解析失败');
                    }
                  }}
                  className="rounded bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                >
                  确认导入
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
