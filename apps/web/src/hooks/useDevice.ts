import { useEffect, useState } from "react";

export type Device = "mobile" | "tablet" | "desktop";

const MOBILE_BREAKPOINT = 768;
const TABLET_BREAKPOINT = 1024;

export function useDevice(): Device {
  const getDevice = (): Device => {
    if (typeof window === "undefined") return "desktop";
    const w = window.innerWidth;
    if (w < MOBILE_BREAKPOINT) return "mobile";
    if (w < TABLET_BREAKPOINT) return "tablet";
    return "desktop";
  };

  const [device, setDevice] = useState<Device>(getDevice);

  useEffect(() => {
    const onResize = () => setDevice(getDevice());
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, []);

  return device;
}

export function useIsMobile(): boolean {
  return useDevice() === "mobile";
}
