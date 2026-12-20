import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Grid,
  Link2,
  Move,
  RotateCcw,
  Save,
  Trash2,
  Unlink,
  Users,
  X,
} from 'lucide-react';
import type {
  CustomerOrder,
  RestaurantTable,
  TableReservation,
  TableShape,
  TableStatus,
  TableType,
} from '../types';

export interface TableDraftPosition {
  posX: number;
  posY: number;
}

interface ChairPosition {
  x: number;
  y: number;
  angleDeg: number;
}

/**
 * Computes evenly distributed chair positions around a circle or rectangle table.
 * Coordinates are centered on (cx, cy) inside an SVG viewBox.
 */
function computeChairPositions(
  shape: TableShape,
  chairsCount: number,
  cx: number,
  cy: number
): ChairPosition[] {
  const count = Math.max(1, Math.min(20, Math.round(chairsCount || 4)));
  const positions: ChairPosition[] = [];

  if (shape === 'circle') {
    const tableRadius = count >= 10 ? 34 : count >= 7 ? 30 : 26;
    const chairOrbit = tableRadius + 13;
    for (let i = 0; i < count; i++) {
      const angle = (i * 2 * Math.PI) / count - Math.PI / 2;
      positions.push({
        x: cx + Math.cos(angle) * chairOrbit,
        y: cy + Math.sin(angle) * chairOrbit,
        angleDeg: (angle * 180) / Math.PI + 90,
      });
    }
    return positions;
  }

  // Rectangle table: distribute chairs along top/bottom sides, and left/right ends when needed.
  const hasEndChairs = count === 2 ? false : count >= 6 || count % 2 === 1;
  const endCountLeft = hasEndChairs ? 1 : 0;
  const endCountRight = hasEndChairs && count >= 2 ? 1 : 0;
  const remaining = Math.max(0, count - endCountLeft - endCountRight);
  const topCount = Math.ceil(remaining / 2);
  const bottomCount = Math.floor(remaining / 2);

  const sideSpan = Math.max(topCount, bottomCount, 2);
  const tableW = Math.min(104, Math.max(58, sideSpan * 24 + 14));
  const tableH = 38;
  const halfW = tableW / 2;
  const halfH = tableH / 2;
  const gap = 12;

  for (let i = 0; i < topCount; i++) {
    const frac = topCount === 1 ? 0.5 : (i + 0.5) / topCount;
    positions.push({
      x: cx - halfW + frac * tableW,
      y: cy - halfH - gap,
      angleDeg: 0,
    });
  }
  for (let i = 0; i < bottomCount; i++) {
    const frac = bottomCount === 1 ? 0.5 : (i + 0.5) / bottomCount;
    positions.push({
      x: cx - halfW + frac * tableW,
      y: cy + halfH + gap,
      angleDeg: 180,
    });
  }
  if (endCountLeft) {
    positions.push({
      x: cx - halfW - gap,
      y: cy,
      angleDeg: -90,
    });
  }
  if (endCountRight) {
    positions.push({
      x: cx + halfW + gap,
      y: cy,
      angleDeg: 90,
    });
  }

  return positions;
}

export function TableGlyphSvg({
  shape,
  chairs,
  status,
  label,
  size = 'md',
  selected = false,
}: {
  shape: TableShape;
  chairs: number;
  status: TableStatus;
  label?: string;
  size?: 'sm' | 'md';
  selected?: boolean;
}) {
  const safeChairs = Math.max(1, Math.min(20, Math.round(chairs || 4)));
  const isAvailable = status === 'available';
  const isReserved = status === 'reserved';

  // Green = available, Red = occupied (and rose/red for reserved so non-available always pops against green)
  const fillColor = isAvailable ? '#0D3B2B' : isReserved ? '#5C1822' : '#68151D';
  const strokeColor = selected
    ? '#D4AF6A'
    : isAvailable
    ? '#22C55E'
    : isReserved
    ? '#F87171'
    : '#EF4444';
  const chairFill = isAvailable ? '#166534' : isReserved ? '#991B1B' : '#991B1B';
  const chairStroke = isAvailable ? '#4ADE80' : '#FCA5A5';
  const textColor = isAvailable ? '#DCFCE7' : '#FEE2E2';

  const cx = 75;
  const cy = 60;
  const chairPositions = computeChairPositions(shape, safeChairs, cx, cy);

  const sideSpan = Math.max(Math.ceil(Math.max(0, safeChairs - 2) / 2), 2);
  const rectW = Math.min(104, Math.max(58, sideSpan * 24 + 14));
  const rectH = 38;
  const circleR = safeChairs >= 10 ? 34 : safeChairs >= 7 ? 30 : 26;

  const widthClass = size === 'sm' ? 'w-28 h-24' : 'w-36 h-28';

  return (
    <svg
      viewBox="0 0 150 120"
      className={`${widthClass} select-none overflow-visible drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]`}
      aria-hidden="true"
    >
      {/* Selected glow halo */}
      {selected &&
        (shape === 'circle' ? (
          <circle
            cx={cx}
            cy={cy}
            r={circleR + 22}
            fill="none"
            stroke="#D4AF6A"
            strokeWidth="2"
            strokeDasharray="5 4"
            opacity="0.85"
          />
        ) : (
          <rect
            x={cx - rectW / 2 - 22}
            y={cy - rectH / 2 - 22}
            width={rectW + 44}
            height={rectH + 44}
            rx="16"
            fill="none"
            stroke="#D4AF6A"
            strokeWidth="2"
            strokeDasharray="5 4"
            opacity="0.85"
          />
        ))}

      {/* Auto-distributed chairs */}
      {chairPositions.map((pos, idx) => (
        <g
          key={idx}
          transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}) rotate(${pos.angleDeg.toFixed(1)})`}
        >
          <rect
            x="-7"
            y="-4.5"
            width="14"
            height="9"
            rx="3.5"
            fill={chairFill}
            stroke={chairStroke}
            strokeWidth="1.2"
          />
          <line
            x1="-4.5"
            y1="-4.5"
            x2="4.5"
            y2="-4.5"
            stroke={chairStroke}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      ))}

      {/* Table top */}
      {shape === 'circle' ? (
        <circle
          cx={cx}
          cy={cy}
          r={circleR}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={selected ? '3' : '2.2'}
        />
      ) : (
        <rect
          x={cx - rectW / 2}
          y={cy - rectH / 2}
          width={rectW}
          height={rectH}
          rx="10"
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={selected ? '3' : '2.2'}
        />
      )}

      {/* Label & chairs count */}
      {label ? (
        <>
          <text
            x={cx}
            y={cy - 2}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={textColor}
            fontSize="13"
            fontWeight="800"
          >
            {label.slice(0, 10)}
          </text>
          <text
            x={cx}
            y={cy + 12}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={isAvailable ? '#86EFAC' : '#FECACA'}
            fontSize="9.5"
            fontWeight="700"
          >
            {safeChairs}
          </text>
        </>
      ) : (
        <text
          x={cx}
          y={cy + 1}
          textAnchor="middle"
          dominantBaseline="middle"
          fill={textColor}
          fontSize="12"
          fontWeight="800"
        >
          {safeChairs}
        </text>
      )}
    </svg>
  );
}

function formatOpenedTime(iso: string | null | undefined, isAr: boolean): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(isAr ? 'ar-AE' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatElapsed(iso: string | null | undefined, nowMs: number, isAr: boolean): string {
  if (!iso) return '';
  const startMs = new Date(iso).getTime();
  if (!Number.isFinite(startMs)) return '';
  const diffMin = Math.max(0, Math.floor((nowMs - startMs) / 60_000));
  if (diffMin < 1) return isAr ? 'الآن' : 'Just now';
  if (diffMin < 60) return isAr ? `${diffMin} د` : `${diffMin}m`;
  const hrs = Math.floor(diffMin / 60);
  const rem = diffMin % 60;
  return isAr ? `${hrs} س ${rem} د` : `${hrs}h ${rem}m`;
}

function getDefaultCoordsForIndex(index: number): TableDraftPosition {
  const col = index % 4;
  const row = Math.floor(index / 4) % 4;
  return {
    posX: Math.round((16 + col * 22.5) * 10) / 10,
    posY: Math.round((20 + row * 24) * 10) / 10,
  };
}

interface FloorPlanBoardProps {
  tables: RestaurantTable[];
  orders: CustomerOrder[];
  reservations: TableReservation[];
  currency: string;
  isAr: boolean;
  isExpired: boolean;
  nowTickMs: number;
  tableTypeLabels: Record<TableType, { ar: string; en: string }>;
  onSaveLayout: (
    positions: Array<{ id: string; posX: number; posY: number; shape?: TableShape }>
  ) => Promise<void>;
  onUpdateTable: (
    tableId: string,
    payload: Partial<{
      tableNumber: string;
      chairs: number;
      tableType: TableType;
      shape: TableShape;
      status: TableStatus;
      manualOccupied: boolean;
      occupiedAt: string | null;
      currentOrderIds: string[];
      notes: string;
    }>
  ) => Promise<void>;
  onReleaseTable: (tableId: string) => Promise<void>;
  onDeleteTable: (tableId: string) => Promise<void>;
}

export const FloorPlanBoard: React.FC<FloorPlanBoardProps> = ({
  tables,
  orders,
  reservations,
  currency,
  isAr,
  isExpired,
  nowTickMs,
  tableTypeLabels,
  onSaveLayout,
  onUpdateTable,
  onReleaseTable,
  onDeleteTable,
}) => {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [draftPositions, setDraftPositions] = useState<Record<string, TableDraftPosition>>({});
  const [dirty, setDirty] = useState(false);
  const [savingLayout, setSavingLayout] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [busyTableId, setBusyTableId] = useState<string | null>(null);
  const [orderToAttachId, setOrderToAttachId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Edit fields for selected table
  const [editNum, setEditNum] = useState('');
  const [editChairs, setEditChairs] = useState('4');
  const [editShape, setEditShape] = useState<TableShape>('rectangle');
  const [editType, setEditType] = useState<TableType>('indoor');
  const [editNotes, setEditNotes] = useState('');

  // Pointer drag state stored in ref to avoid re-registering listeners
  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  // Sync draft positions when table list changes (unless user has unsaved drags)
  useEffect(() => {
    setDraftPositions((prev) => {
      const next: Record<string, TableDraftPosition> = {};
      tables.forEach((tbl, idx) => {
        if (dirty && prev[tbl.id]) {
          next[tbl.id] = prev[tbl.id];
        } else if (
          typeof tbl.posX === 'number' &&
          Number.isFinite(tbl.posX) &&
          typeof tbl.posY === 'number' &&
          Number.isFinite(tbl.posY)
        ) {
          next[tbl.id] = { posX: tbl.posX, posY: tbl.posY };
        } else {
          next[tbl.id] = getDefaultCoordsForIndex(idx);
        }
      });
      return next;
    });
  }, [tables, dirty]);

  const selectedTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) || null,
    [tables, selectedTableId]
  );

  // Keep inspector inputs synced with selected table
  useEffect(() => {
    if (!selectedTable) return;
    setEditNum(selectedTable.tableNumber);
    setEditChairs(String(selectedTable.chairs));
    setEditShape(selectedTable.shape || 'rectangle');
    setEditType(selectedTable.tableType);
    setEditNotes(selectedTable.notes || '');
    setOrderToAttachId('');
    setConfirmDeleteId(null);
  }, [selectedTable?.id, selectedTable?.tableNumber, selectedTable?.chairs, selectedTable?.shape, selectedTable?.tableType, selectedTable?.notes]);

  const availableCount = tables.filter((t) => t.status === 'available').length;
  const occupiedCount = tables.filter((t) => t.status !== 'available').length;

  const activeOrdersForRestaurant = useMemo(
    () =>
      orders.filter((o) => o.status !== 'cancelled' && o.status !== 'completed'),
    [orders]
  );

  const getLinkedOrders = (tbl: RestaurantTable): CustomerOrder[] => {
    const idSet = new Set(tbl.currentOrderIds || []);
    const normalizedNum = tbl.tableNumber.trim().toLowerCase();
    return activeOrdersForRestaurant.filter(
      (o) =>
        idSet.has(o.id) ||
        (o.fulfillmentType === 'dine_in' &&
          (o.tableNumber || '').trim().toLowerCase() === normalizedNum)
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>, tbl: RestaurantTable) => {
    if (isExpired) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      id: tbl.id,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
    setDraggingId(tbl.id);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>, tbl: RestaurantTable) => {
    if (!dragRef.current || dragRef.current.id !== tbl.id || !canvasRef.current) return;
    const dx = Math.abs(e.clientX - dragRef.current.startX);
    const dy = Math.abs(e.clientY - dragRef.current.startY);
    if (dx > 4 || dy > 4) {
      dragRef.current.moved = true;
    }
    if (!dragRef.current.moved) return;

    const rect = canvasRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    let pctX = ((e.clientX - rect.left) / rect.width) * 100;
    let pctY = ((e.clientY - rect.top) / rect.height) * 100;
    if (snapToGrid) {
      pctX = Math.round(pctX / 2) * 2;
      pctY = Math.round(pctY / 2) * 2;
    }
    pctX = Math.max(9, Math.min(91, Math.round(pctX * 10) / 10));
    pctY = Math.max(12, Math.min(88, Math.round(pctY * 10) / 10));

    setDraftPositions((prev) => ({
      ...prev,
      [tbl.id]: { posX: pctX, posY: pctY },
    }));
    setDirty(true);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>, tbl: RestaurantTable) => {
    const info = dragRef.current;
    if (!info || info.id !== tbl.id) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!info.moved) {
      setSelectedTableId((prev) => (prev === tbl.id ? null : tbl.id));
    } else {
      setSelectedTableId(tbl.id);
    }
    dragRef.current = null;
    setDraggingId(null);
  };

  const handleAutoArrange = () => {
    const next: Record<string, TableDraftPosition> = {};
    tables.forEach((tbl, idx) => {
      next[tbl.id] = getDefaultCoordsForIndex(idx);
    });
    setDraftPositions(next);
    setDirty(true);
  };

  const handleSaveLayout = async () => {
    if (tables.length === 0) return;
    setSavingLayout(true);
    try {
      const payload = tables.map((tbl, idx) => {
        const pos = draftPositions[tbl.id] || getDefaultCoordsForIndex(idx);
        return {
          id: tbl.id,
          posX: pos.posX,
          posY: pos.posY,
          shape: tbl.shape || 'rectangle',
        };
      });
      await onSaveLayout(payload);
      setDirty(false);
    } finally {
      setSavingLayout(false);
    }
  };

  const handleToggleOpenClose = async (tbl: RestaurantTable) => {
    if (isExpired) return;
    setBusyTableId(tbl.id);
    try {
      if (tbl.status === 'available') {
        await onUpdateTable(tbl.id, {
          status: 'occupied',
          manualOccupied: true,
          occupiedAt: new Date().toISOString(),
        });
      } else {
        await onReleaseTable(tbl.id);
      }
    } finally {
      setBusyTableId(null);
    }
  };

  const handleSaveSelectedProps = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTable || isExpired) return;
    setBusyTableId(selectedTable.id);
    try {
      await onUpdateTable(selectedTable.id, {
        tableNumber: editNum.trim() || selectedTable.tableNumber,
        chairs: Math.max(1, Math.min(30, Number(editChairs) || 4)),
        shape: editShape,
        tableType: editType,
        notes: editNotes.trim(),
      });
    } finally {
      setBusyTableId(null);
    }
  };

  const handleAttachOrder = async () => {
    if (!selectedTable || !orderToAttachId || isExpired) return;
    const currentIds = new Set(selectedTable.currentOrderIds || []);
    currentIds.add(orderToAttachId);
    setBusyTableId(selectedTable.id);
    try {
      await onUpdateTable(selectedTable.id, {
        currentOrderIds: Array.from(currentIds),
        status: 'occupied',
        manualOccupied: true,
        occupiedAt: selectedTable.occupiedAt || new Date().toISOString(),
      });
      setOrderToAttachId('');
    } finally {
      setBusyTableId(null);
    }
  };

  const handleDetachOrder = async (orderId: string) => {
    if (!selectedTable || isExpired) return;
    const nextIds = (selectedTable.currentOrderIds || []).filter((id) => id !== orderId);
    setBusyTableId(selectedTable.id);
    try {
      await onUpdateTable(selectedTable.id, { currentOrderIds: nextIds });
    } finally {
      setBusyTableId(null);
    }
  };

  const selectedLinkedOrders = selectedTable ? getLinkedOrders(selectedTable) : [];
  const selectedActiveRes = selectedTable
    ? reservations.find(
        (r) =>
          r.tableId === selectedTable.id &&
          r.status !== 'cancelled' &&
          (!r.endsAt || new Date(r.endsAt).getTime() > nowTickMs)
      )
    : undefined;
  const attachableOrders = selectedTable
    ? activeOrdersForRestaurant.filter(
        (o) => !(selectedTable.currentOrderIds || []).includes(o.id)
      )
    : [];

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#F5EFE6]">
            <Move className="w-4 h-4 text-[#D4AF6A]" />
            <span>{isAr ? 'مخطط الصالة التفاعلي' : 'Interactive Floor Plan'}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-emerald-300 font-bold">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-400/30" />
              {isAr ? `متاحة: ${availableCount}` : `Available: ${availableCount}`}
            </span>
            <span className="text-[#4A4137]">|</span>
            <span className="inline-flex items-center gap-1.5 text-red-300 font-bold">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-red-400/30" />
              {isAr ? `مشغولة / محجوزة: ${occupiedCount}` : `Occupied / Reserved: ${occupiedCount}`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setSnapToGrid((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-semibold transition-colors ${
              snapToGrid
                ? 'border-[#D4AF6A]/60 bg-[#D4AF6A]/15 text-[#D4AF6A]'
                : 'border-[#2D261E] bg-[#191612] text-[#A89D8D] hover:text-[#F5EFE6]'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>{isAr ? 'محاذاة للشبكة' : 'Snap Grid'}</span>
          </button>

          <button
            type="button"
            disabled={isExpired || tables.length === 0}
            onClick={handleAutoArrange}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#2D261E] bg-[#191612] text-[#E6DCCB] hover:border-[#D4AF6A]/50 font-semibold disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isAr ? 'ترتيب تلقائي' : 'Auto Arrange'}</span>
          </button>

          <button
            type="button"
            disabled={isExpired || !dirty || savingLayout}
            onClick={handleSaveLayout}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl font-extrabold transition-all disabled:opacity-45 ${
              dirty
                ? 'bg-[#D4AF6A] text-[#090807] hover:bg-[#E2C285] shadow-[0_0_20px_rgba(212,175,106,0.28)]'
                : 'bg-[#1F1B16] text-[#A89D8D] border border-[#2D261E]'
            }`}
          >
            {savingLayout ? (
              <span>...</span>
            ) : dirty ? (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>{isAr ? 'حفظ التخطيط' : 'Save Layout'}</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>{isAr ? 'التخطيط محفوظ' : 'Layout Saved'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Split: Canvas + Selected Table Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div
          className={`${
            selectedTable ? 'xl:col-span-8' : 'xl:col-span-12'
          } rounded-2xl border border-[#2D261E] bg-[#0E0C0A] overflow-hidden`}
        >
          <div className="px-4 py-2.5 border-b border-[#241E17] bg-[#14110E] flex items-center justify-between text-[11px] text-[#A89D8D]">
            <span>
              {isAr
                ? 'اسحب أي طاولة لترتيب موقعها في الصالة، ثم اضغط عليها لفتحها (أحمر) أو إغلاقها (أخضر) أو ربط طلب.'
                : 'Drag any table to arrange your floor plan, or tap it to Open (Red), Close (Green), or link orders.'}
            </span>
            {dirty && (
              <span className="text-amber-300 font-bold whitespace-nowrap">
                {isAr ? 'تغييرات غير محفوظة' : 'Unsaved changes'}
              </span>
            )}
          </div>

          <div
            ref={canvasRef}
            className="relative w-full h-[520px] sm:h-[580px] select-none touch-none overflow-hidden"
            style={{
              backgroundImage:
                'radial-gradient(circle at 1px 1px, rgba(212,175,106,0.16) 1px, transparent 0)',
              backgroundSize: '28px 28px',
            }}
          >
            {tables.length === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                <Users className="w-10 h-10 text-[#D4AF6A]/45 mb-3" />
                <p className="text-sm font-bold text-[#F5EFE6]">
                  {isAr ? 'لا توجد طاولات على المخطط بعد' : 'No tables on the floor plan yet'}
                </p>
                <p className="text-xs text-[#A89D8D] mt-1 max-w-sm">
                  {isAr
                    ? 'أضف أول طاولة من النموذج أعلاه ليتم رسمها تلقائياً مع الكراسي حولها.'
                    : 'Add your first table using the form above to auto-draw it with chairs.'}
                </p>
              </div>
            ) : (
              tables.map((tbl, idx) => {
                const pos = draftPositions[tbl.id] || getDefaultCoordsForIndex(idx);
                const shape: TableShape = tbl.shape || 'rectangle';
                const isAvailable = tbl.status === 'available';
                const isSelected = selectedTableId === tbl.id;
                const linkedOrders = getLinkedOrders(tbl);
                const openedAt = tbl.occupiedAt;
                const elapsed = !isAvailable ? formatElapsed(openedAt, nowTickMs, isAr) : '';

                return (
                  <div
                    key={tbl.id}
                    role="button"
                    tabIndex={0}
                    onPointerDown={(e) => handlePointerDown(e, tbl)}
                    onPointerMove={(e) => handlePointerMove(e, tbl)}
                    onPointerUp={(e) => handlePointerUp(e, tbl)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedTableId((prev) => (prev === tbl.id ? null : tbl.id));
                      }
                    }}
                    style={{
                      left: `${pos.posX}%`,
                      top: `${pos.posY}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`absolute flex flex-col items-center cursor-grab active:cursor-grabbing transition-shadow ${
                      draggingId === tbl.id ? 'z-30 scale-105' : isSelected ? 'z-20' : 'z-10'
                    }`}
                  >
                    <TableGlyphSvg
                      shape={shape}
                      chairs={tbl.chairs}
                      status={tbl.status}
                      label={tbl.tableNumber}
                      selected={isSelected}
                    />
                    <div
                      className={`-mt-2 px-2.5 py-0.5 rounded-lg border text-[10px] font-bold flex items-center gap-1.5 backdrop-blur-sm whitespace-nowrap ${
                        isAvailable
                          ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
                          : 'bg-red-950/90 border-red-500/60 text-red-100'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isAvailable ? 'bg-emerald-400' : 'bg-red-400'
                        }`}
                      />
                      <span>
                        {isAvailable
                          ? isAr
                            ? 'متاحة'
                            : 'Available'
                          : tbl.status === 'reserved'
                          ? isAr
                            ? 'محجوزة'
                            : 'Reserved'
                          : isAr
                          ? 'مشغولة'
                          : 'Occupied'}
                      </span>
                      {elapsed && (
                        <>
                          <span className="opacity-50">·</span>
                          <span className="font-mono-tabular">{elapsed}</span>
                        </>
                      )}
                      {linkedOrders.length > 0 && (
                        <>
                          <span className="opacity-50">·</span>
                          <span className="text-[#D4AF6A] font-mono-tabular">
                            {linkedOrders.length} {isAr ? 'طلب' : 'ord'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Selected Table Control Panel */}
        {selectedTable && (
          <div className="xl:col-span-4 rounded-2xl border border-[#2D261E] bg-[#12100E] p-4 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-[#241E17] pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-extrabold text-[#F5EFE6]">
                    {isAr ? `طاولة ${selectedTable.tableNumber}` : `Table ${selectedTable.tableNumber}`}
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${
                      selectedTable.status === 'available'
                        ? 'bg-emerald-950/75 text-emerald-300 border-emerald-500/40'
                        : 'bg-red-950/75 text-red-200 border-red-500/50'
                    }`}
                  >
                    {selectedTable.status === 'available'
                      ? isAr
                        ? 'متاحة (أخضر)'
                        : 'Available (Green)'
                      : selectedTable.status === 'reserved'
                      ? isAr
                        ? 'محجوزة'
                        : 'Reserved'
                      : isAr
                      ? 'مشغولة (أحمر)'
                      : 'Occupied (Red)'}
                  </span>
                </div>
                <div className="text-[11px] text-[#A89D8D] mt-1 flex flex-wrap items-center gap-2 font-mono-tabular">
                  <span>
                    {selectedTable.chairs} {isAr ? 'كراسي' : 'chairs'}
                  </span>
                  <span>·</span>
                  <span className="font-sans">
                    {isAr
                      ? tableTypeLabels[selectedTable.tableType].ar
                      : tableTypeLabels[selectedTable.tableType].en}
                  </span>
                  <span>·</span>
                  <span className="font-sans">
                    {(selectedTable.shape || 'rectangle') === 'circle'
                      ? isAr
                        ? 'دائرية'
                        : 'Circle'
                      : isAr
                      ? 'مستطيلة'
                      : 'Rectangle'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTableId(null)}
                aria-label="Close panel"
                className="p-1.5 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6] hover:bg-[#1E1914]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Opened Timestamp */}
            {selectedTable.status !== 'available' && (selectedTable.occupiedAt || selectedActiveRes) && (
              <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/35 text-xs text-red-100 space-y-1">
                {selectedTable.occupiedAt && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-red-200">
                      <Clock className="w-3.5 h-3.5" />
                      {isAr ? 'وقت الفتح:' : 'Opened at:'}
                    </span>
                    <span className="font-mono-tabular font-bold">
                      {formatOpenedTime(selectedTable.occupiedAt, isAr)} (
                      {formatElapsed(selectedTable.occupiedAt, nowTickMs, isAr)})
                    </span>
                  </div>
                )}
                {selectedActiveRes && (
                  <div className="flex items-center justify-between gap-2 text-amber-200">
                    <span>{isAr ? 'حجز نشط:' : 'Active Reservation:'}</span>
                    <span className="font-mono-tabular font-bold">
                      {selectedActiveRes.customerName} · {selectedActiveRes.time}
                      {selectedActiveRes.endTime ? ` ← ${selectedActiveRes.endTime}` : ''}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Primary Manual Color Control: Open (Red) / Close (Green) */}
            <button
              type="button"
              disabled={isExpired || busyTableId === selectedTable.id}
              onClick={() => handleToggleOpenClose(selectedTable)}
              className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold transition-all disabled:opacity-50 ${
                selectedTable.status === 'available'
                  ? 'bg-red-600 hover:bg-red-500 text-white shadow-[0_8px_24px_rgba(220,38,38,0.28)]'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_8px_24px_rgba(16,185,129,0.28)]'
              }`}
            >
              {busyTableId === selectedTable.id
                ? '...'
                : selectedTable.status === 'available'
                ? isAr
                  ? 'فتح الطاولة الآن (تحويل إلى أحمر)'
                  : 'Open Table Now (Set Red)'
                : isAr
                ? 'إغلاق وتفريغ الطاولة (تحويل إلى أخضر)'
                : 'Close & Free Table (Set Green)'}
            </button>

            {/* Linked Orders Section */}
            <div className="space-y-2.5 pt-1 border-t border-[#241E17]">
              <div className="flex items-center justify-between text-xs font-bold text-[#E6DCCB]">
                <span>{isAr ? 'طلبات الطاولة النشطة' : 'Active Table Orders'}</span>
                <span className="font-mono-tabular text-[#D4AF6A]">{selectedLinkedOrders.length}</span>
              </div>

              {selectedLinkedOrders.length === 0 ? (
                <div className="p-3 rounded-xl bg-[#191612] border border-[#2D261E] text-[11px] text-[#A89D8D]">
                  {isAr
                    ? 'لا توجد طلبات مرتبطة بهذه الطاولة حالياً.'
                    : 'No active orders linked to this table.'}
                </div>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {selectedLinkedOrders.map((ord) => {
                    const isExplicitlyLinked = (selectedTable.currentOrderIds || []).includes(ord.id);
                    return (
                      <div
                        key={ord.id}
                        className="p-2.5 rounded-xl bg-[#191612] border border-[#2D261E] text-[11px] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#F5EFE6] font-mono-tabular truncate">
                            #{ord.orderNumber} · {ord.customerName}
                          </div>
                          <div className="text-[#A89D8D] font-mono-tabular">
                            {(ord.grandTotal ?? 0).toFixed(2)} {currency} · {ord.items.length}{' '}
                            {isAr ? 'صنف' : 'items'}
                          </div>
                        </div>
                        {isExplicitlyLinked && (
                          <button
                            type="button"
                            disabled={isExpired || busyTableId === selectedTable.id}
                            onClick={() => handleDetachOrder(ord.id)}
                            title={isAr ? 'فك ربط الطلب' : 'Unlink order'}
                            className="p-1.5 rounded-lg text-[#A89D8D] hover:text-red-300 hover:bg-red-950/40 shrink-0"
                          >
                            <Unlink className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {attachableOrders.length > 0 && (
                <div className="flex items-center gap-2">
                  <select
                    value={orderToAttachId}
                    onChange={(e) => setOrderToAttachId(e.target.value)}
                    className="flex-1 min-w-0 bg-[#191612] border border-[#2D261E] rounded-xl px-2.5 py-1.5 text-[11px] text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  >
                    <option value="">
                      {isAr ? 'اختر طلباً لربطه بالطاولة...' : 'Select an order to link...'}
                    </option>
                    {attachableOrders.map((ord) => (
                      <option key={ord.id} value={ord.id}>
                        #{ord.orderNumber} — {ord.customerName} ({(ord.grandTotal ?? 0).toFixed(2)} {currency})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!orderToAttachId || isExpired || busyTableId === selectedTable.id}
                    onClick={handleAttachOrder}
                    className="px-3 py-1.5 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/45 text-[#D4AF6A] hover:bg-[#D4AF6A]/25 text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-40 shrink-0"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>{isAr ? 'ربط' : 'Link'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Edit Properties Form */}
            <form onSubmit={handleSaveSelectedProps} className="space-y-3 pt-2 border-t border-[#241E17]">
              <div className="text-xs font-bold text-[#E6DCCB]">
                {isAr ? 'تعديل شكل وبيانات الطاولة' : 'Edit Table Shape & Details'}
              </div>

              <div className="flex justify-center py-1 bg-[#090807] rounded-xl border border-[#241E17]">
                <TableGlyphSvg
                  shape={editShape}
                  chairs={Math.max(1, Math.min(30, Number(editChairs) || 4))}
                  status={selectedTable.status}
                  label={editNum || selectedTable.tableNumber}
                  size="sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="block text-[11px] text-[#A89D8D] mb-1">
                    {isAr ? 'رقم / اسم الطاولة' : 'Table # / Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={editNum}
                    onChange={(e) => setEditNum(e.target.value)}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-2.5 py-1.5 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#A89D8D] mb-1">
                    {isAr ? 'عدد الكراسي' : 'Chairs'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    required
                    value={editChairs}
                    onChange={(e) => setEditChairs(e.target.value)}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-2.5 py-1.5 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#A89D8D] mb-1">
                    {isAr ? 'شكل الطاولة' : 'Shape'}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditShape('rectangle')}
                      className={`py-1.5 rounded-lg border text-[11px] font-bold ${
                        editShape === 'rectangle'
                          ? 'bg-[#D4AF6A] text-[#090807] border-[#D4AF6A]'
                          : 'bg-[#191612] text-[#A89D8D] border-[#2D261E]'
                      }`}
                    >
                      {isAr ? 'مستطيلة' : 'Rect'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditShape('circle')}
                      className={`py-1.5 rounded-lg border text-[11px] font-bold ${
                        editShape === 'circle'
                          ? 'bg-[#D4AF6A] text-[#090807] border-[#D4AF6A]'
                          : 'bg-[#191612] text-[#A89D8D] border-[#2D261E]'
                      }`}
                    >
                      {isAr ? 'دائرية' : 'Circle'}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-[#A89D8D] mb-1">
                    {isAr ? 'القسم' : 'Zone'}
                  </label>
                  <select
                    value={editType}
                    onChange={(e) => setEditType(e.target.value as TableType)}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-2 py-1.5 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  >
                    <option value="indoor">{tableTypeLabels.indoor[isAr ? 'ar' : 'en']}</option>
                    <option value="family">{tableTypeLabels.family[isAr ? 'ar' : 'en']}</option>
                    <option value="outdoor">{tableTypeLabels.outdoor[isAr ? 'ar' : 'en']}</option>
                    <option value="vip">{tableTypeLabels.vip[isAr ? 'ar' : 'en']}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[#A89D8D] mb-1">
                  {isAr ? 'ملاحظات الموقع' : 'Location Note'}
                </label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-2.5 py-1.5 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isExpired || busyTableId === selectedTable.id}
                  className="flex-1 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
                >
                  {isAr ? 'حفظ التعديلات' : 'Save Changes'}
                </button>
                {confirmDeleteId === selectedTable.id ? (
                  <button
                    type="button"
                    disabled={isExpired || busyTableId === selectedTable.id}
                    onClick={async () => {
                      await onDeleteTable(selectedTable.id);
                      setSelectedTableId(null);
                      setConfirmDeleteId(null);
                    }}
                    className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
                  >
                    {isAr ? 'تأكيد الحذف' : 'Confirm'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isExpired}
                    onClick={() => setConfirmDeleteId(selectedTable.id)}
                    aria-label={isAr ? 'حذف الطاولة' : 'Delete table'}
                    className="p-2 rounded-xl border border-[#2D261E] text-[#A89D8D] hover:text-red-400 hover:border-red-500/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
