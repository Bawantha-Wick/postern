import React, { useCallback, useRef, useState } from 'react';

interface ResizablePanelsProps {
  /** 'vertical' = panels stacked top/bottom; 'horizontal' = side by side. */
  direction: 'vertical' | 'horizontal';
  first: React.ReactNode;
  second: React.ReactNode;
  /** Initial size of the first panel, as a percentage (0–100). */
  initial?: number;
  min?: number;
  max?: number;
}

/**
 * A dependency-free resizable splitter. Drag the divider to resize the two
 * panels; double-click resets to the initial ratio.
 */
export const ResizablePanels: React.FC<ResizablePanelsProps> = ({
  direction,
  first,
  second,
  initial = 50,
  min = 15,
  max = 85,
}) => {
  const [ratio, setRatio] = useState(initial);
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const isVertical = direction === 'vertical';

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      if (!draggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const pos = isVertical
        ? ((e.clientY - rect.top) / rect.height) * 100
        : ((e.clientX - rect.left) / rect.width) * 100;
      setRatio(Math.min(max, Math.max(min, pos)));
    },
    [isVertical, min, max]
  );

  const stopDrag = useCallback(() => {
    draggingRef.current = false;
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', stopDrag);
  }, [onPointerMove]);

  const startDrag = useCallback(() => {
    draggingRef.current = true;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = isVertical ? 'row-resize' : 'col-resize';
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', stopDrag);
  }, [isVertical, onPointerMove, stopDrag]);

  return (
    <div
      ref={containerRef}
      className={`flex min-h-0 min-w-0 flex-1 ${isVertical ? 'flex-col' : 'flex-row'}`}
    >
      <div
        className="flex min-h-0 min-w-0 flex-col overflow-hidden"
        style={{ flexBasis: `${ratio}%` }}
      >
        {first}
      </div>

      <div
        onPointerDown={startDrag}
        onDoubleClick={() => setRatio(initial)}
        role="separator"
        aria-orientation={isVertical ? 'horizontal' : 'vertical'}
        className={`group relative shrink-0 bg-border transition-colors hover:bg-accent ${
          isVertical ? 'h-px w-full cursor-row-resize' : 'h-full w-px cursor-col-resize'
        }`}
      >
        {/* Invisible larger hit area */}
        <span
          className={`absolute ${
            isVertical
              ? '-top-1.5 left-0 h-3 w-full'
              : '-left-1.5 top-0 h-full w-3'
          }`}
        />
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {second}
      </div>
    </div>
  );
};
