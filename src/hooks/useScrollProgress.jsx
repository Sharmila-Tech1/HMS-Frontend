import { useState, useEffect } from 'react';
export function useScrollProgress() {
    const [scrollProgress, setScrollProgress] = useState(0);
    const [isScrolled, setIsScrolled] = useState(false);
    useEffect(() => {
        const handleScroll = () => {
            const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
            const currentScroll = window.scrollY;
            const progress = totalHeight > 0 ? (currentScroll / totalHeight) * 100 : 0;
            setScrollProgress(Math.min(100, Math.max(0, progress)));
            setIsScrolled(currentScroll > 40);
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        handleScroll();
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);
    return { scrollProgress, isScrolled };
}
