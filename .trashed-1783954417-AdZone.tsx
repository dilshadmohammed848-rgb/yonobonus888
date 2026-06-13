import React, { useEffect, useRef } from 'react';

interface AdZoneProps {
  code?: string;
  enabled?: boolean;
}

export function AdZone({ code, enabled = true }: AdZoneProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled || !code || !code.trim()) {
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
      return;
    }

    try {
      if (containerRef.current) {
        containerRef.current.innerHTML = code;
        
        // Find and run any script tags inside the injected HTML safely
        const scripts = containerRef.current.querySelectorAll('script');
        scripts.forEach(oldScript => {
          const newScript = document.createElement('script');
          
          // Copy all script attributes
          Array.from(oldScript.attributes).forEach((attr: any) => {
            newScript.setAttribute(attr.name, attr.value);
          });
          
          // Set script inner content
          newScript.appendChild(document.createTextNode(oldScript.innerHTML));
          
          // Replace script block to force browser evaluation
          oldScript.parentNode?.replaceChild(newScript, oldScript);
        });

        // Trigger Google Adsense placement push event if applicable
        try {
          const win = window as any;
          win.adsbygoogle = win.adsbygoogle || [];
          win.adsbygoogle.push({});
        } catch (_) {
          // Silent catch in case of multiple ad pushes or adblockers
        }
      }
    } catch (e) {
      console.error('Error rendering Google AdSense spot:', e);
    }
  }, [code, enabled]);

  if (!enabled || !code || !code.trim()) {
    return null;
  }

  return (
    <div className="w-full flex justify-center py-4 my-2 overflow-hidden bg-emerald-950/20 border border-green-900/30 rounded-2xl">
      <div 
        ref={containerRef} 
        className="w-full max-w-full flex justify-center items-center overflow-x-auto min-h-[50px]"
        id="adsense-slot"
      />
    </div>
  );
}
