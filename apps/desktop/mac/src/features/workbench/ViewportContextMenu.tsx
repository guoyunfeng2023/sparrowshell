import { useLayoutEffect, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import { contextMenuPosition } from './remoteFileUtils';

export function ViewportContextMenu({ anchor, menuRef, className, label, children }: {
  anchor: { x: number; y: number };
  menuRef: RefObject<HTMLDivElement | null>;
  className: string;
  label: string;
  children: ReactNode;
}) {
  const [position, setPosition] = useState({ x: anchor.x, y: anchor.y, visible: false });

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const updatePosition = () => {
      const next = contextMenuPosition(anchor.x, anchor.y, menu.offsetWidth, menu.offsetHeight, window.innerWidth, window.innerHeight);
      setPosition({ ...next, visible: true });
    };
    updatePosition();
    const observer = new ResizeObserver(updatePosition);
    observer.observe(menu);
    return () => observer.disconnect();
  }, [anchor.x, anchor.y, menuRef]);

  return createPortal(
    <div
      ref={menuRef}
      className={className}
      role="menu"
      aria-label={label}
      style={{ left: position.x, top: position.y, visibility: position.visible ? 'visible' : 'hidden' }}
      onContextMenu={(event) => { event.preventDefault(); event.stopPropagation(); }}
    >
      {children}
    </div>,
    document.body,
  );
}
