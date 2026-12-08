import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Volume2, Image as ImageIcon, Film } from 'lucide-react';
import { RoomGalleryItem } from '../types/holiday';
import { audioEngine } from '../lib/audioEngine';

interface RoomMediaModalProps {
  item: RoomGalleryItem | null;
  onClose: () => void;
}

/**
 * Interactive Room Gallery Lightbox:
 * - For videos: immediately suspends ALL background audio (Christmas song + train)
 *   so ONLY the video's sound plays, then smoothly restores background audio on close!
 * - For photos: displays the framed photo cleanly with light backdrop blur.
 */
export const RoomMediaModal: React.FC<RoomMediaModalProps> = ({ item, onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!item) return;
    if (item.type === 'video') {
      audioEngine.suspendForVideo();
      const v = videoRef.current;
      if (v) {
        v.muted = false;
        v.volume = 1.0;
        v.play().catch(() => {});
      }
      return () => {
        audioEngine.resumeAfterVideo();
      };
    }
  }, [item]);

  if (!item) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-[60] bg-[#070b09]/68 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 300, damping: 26 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-2xl rounded-[1.8rem] bg-[#101613]/95 border border-[#f0d18c]/35 p-4 sm:p-5 shadow-[0_32px_96px_rgba(0,0,0,0.85)]"
        >
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#f5d896]">
              {item.type === 'video' ? (
                <>
                  <Film className="w-4 h-4 text-amber-300" />
                  <span>{item.title}</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/30 text-[10px] text-amber-200">
                    <Volume2 className="w-3 h-3" />
                    ვიდეოს ხმა ჩართულია
                  </span>
                </>
              ) : (
                <>
                  <ImageIcon className="w-4 h-4 text-amber-300" />
                  <span>{item.title}</span>
                </>
              )}
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-[#f5ead4] transition cursor-pointer"
              aria-label="დახურვა"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="rounded-2xl overflow-hidden bg-black/70 border border-[#f0d18c]/20 flex items-center justify-center max-h-[75dvh]">
            {item.type === 'video' ? (
              <video
                ref={videoRef}
                src={item.src}
                controls
                autoPlay
                playsInline
                className="w-full max-h-[72dvh] object-contain"
              />
            ) : (
              <img
                src={item.src}
                alt={item.title}
                className="w-full max-h-[72dvh] object-contain"
              />
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
