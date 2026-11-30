import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export type MascotReaction = 'IDLE' | 'EMAIL' | 'PASSWORD' | 'PASSWORD_VISIBLE' | 'ERROR' | 'SUCCESS';

interface BrandQuadMascotsProps {
  reaction: MascotReaction;
}

export const BrandQuadMascots: React.FC<BrandQuadMascotsProps> = ({ reaction }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Normalized cursor coordinate from -1 to 1
  const [lookPos, setLookPos] = useState({ x: 0, y: 0 });
  const [isBlinking, setIsBlinking] = useState(false);

  // ── Smooth Window Mouse Tracking ─────────────────────────────────────────────
  useEffect(() => {
    let animationFrameId: number;

    const handleMouseMove = (e: MouseEvent) => {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = requestAnimationFrame(() => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        const deltaX = e.clientX - centerX;
        const deltaY = e.clientY - centerY;

        const angle = Math.atan2(deltaY, deltaX);
        const distance = Math.min(1, Math.hypot(deltaX, deltaY) / 320);

        setLookPos({
          x: Math.cos(angle) * distance,
          y: Math.sin(angle) * distance,
        });
      });
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  // ── Synchronized Natural Blinking (Only during idle) ─────────────────────────
  useEffect(() => {
    const blinkInterval = setInterval(() => {
      if (reaction === 'IDLE') {
        setIsBlinking(true);
        setTimeout(() => setIsBlinking(false), 140);
      }
    }, 3500);

    return () => clearInterval(blinkInterval);
  }, [reaction]);

  // ── Unified Reactions for All 4 Mascots ──────────────────────────────────────
  // Eye button open/show password -> EYES CLOSE TIGHT!
  // Eye button undo/hide password or email typing -> EYES OPEN (looking down)!
  // Idle cursor -> EYES OPEN (tracking mouse cursor)!
  const isLookingDown = reaction === 'EMAIL';
  const isEyesClosed = reaction === 'PASSWORD_VISIBLE';
  const isError = reaction === 'ERROR';
  const isSuccess = reaction === 'SUCCESS';

  // Energetic cartoon "No, no, no!" head shake animation for wrong password
  const errorHeadShake = {
    rotateZ: [0, -18, 18, -16, 16, -12, 12, -8, 8, -4, 4, 0, -14, 14, -10, 10, -6, 6, 0],
    x: [0, -8, 8, -7, 7, -5, 5, -3, 3, -1, 1, 0, -6, 6, -4, 4, -2, 2, 0],
  };

  return (
    <div
      ref={containerRef}
      className="relative w-[280px] sm:w-[340px] md:w-[370px] h-[115px] sm:h-[135px] md:h-[145px] flex items-end justify-center select-none pointer-events-none scale-90 sm:scale-100 origin-bottom"
    >
      {/* ── Success Sparkles / Confetti Burst ── */}
      <AnimatePresence>
        {isSuccess && (
          <>
            {[
              { id: 1, x: -80, y: -65, color: '#FACC15', delay: 0 },
              { id: 2, x: -35, y: -85, color: '#2563EB', delay: 0.05 },
              { id: 3, x: 25, y: -90, color: '#22C55E', delay: 0.1 },
              { id: 4, x: 75, y: -70, color: '#F43F5E', delay: 0.15 },
            ].map((spark) => (
              <motion.div
                key={spark.id}
                initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                animate={{
                  opacity: [0, 1, 0],
                  scale: [0.6, 1.4, 0.2],
                  x: spark.x,
                  y: spark.y,
                }}
                transition={{ duration: 0.7, delay: spark.delay, ease: 'easeOut' }}
                className="absolute top-1/2 left-1/2 w-3 h-3 rounded-full z-30"
                style={{ backgroundColor: spark.color }}
              />
            ))}
          </>
        )}
      </AnimatePresence>

      {/* ── Crisp, Clean Vector SVG (Pure transparent background, zero blur) ── */}
      <svg
        viewBox="0 0 340 145"
        className="w-full h-full overflow-visible"
      >
        <defs>
          {/* 1. Yellow Gradient */}
          <linearGradient id="gYellow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="40%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#EAB308" />
          </linearGradient>

          {/* 2. Blue Gradient */}
          <linearGradient id="gBlue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="50%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>

          {/* 3. Green Gradient */}
          <linearGradient id="gGreen" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4ADE80" />
            <stop offset="50%" stopColor="#22C55E" />
            <stop offset="100%" stopColor="#16A34A" />
          </linearGradient>

          {/* 4. Pink Gradient */}
          <linearGradient id="gPink" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FB7185" />
            <stop offset="50%" stopColor="#F43F5E" />
            <stop offset="100%" stopColor="#E11D48" />
          </linearGradient>
        </defs>

        {/* ═════════════════════════════════════════════════════════════ */}
        {/* MASCOT 1: YELLOW ARCH (FIRST IN LOGO)                         */}
        {/* ═════════════════════════════════════════════════════════════ */}
        <motion.g
          animate={
            isError
              ? errorHeadShake
              : isSuccess
              ? { y: [0, -22, 0, -10, 0] }
              : isLookingDown
              ? { y: 4, rotate: 2 }
              : {
                  x: lookPos.x * 12,
                  y: lookPos.y * 6,
                  rotate: lookPos.x * 7,
                }
          }
          transition={
            isError
              ? { duration: 1.5, ease: 'easeInOut' }
              : isSuccess
              ? { duration: 0.85, ease: 'easeInOut', delay: 0 }
              : {
                  type: 'spring',
                  stiffness: 220,
                  damping: 20,
                }
          }
          style={{ transformOrigin: '56px 145px' }}
        >
          {/* Main Body */}
          <path
            d="M 28,145 L 28,48 C 28,18 84,18 84,48 L 84,145 Z"
            fill="url(#gYellow)"
          />
          {/* Top 3D Gloss Highlight */}
          <path
            d="M 38,44 C 38,30 74,30 74,44"
            stroke="#FEF08A"
            strokeWidth="3.5"
            fill="none"
            strokeLinecap="round"
            opacity="0.8"
          />

          {/* Face Elements */}
          <g transform={`translate(${isLookingDown ? 0 : lookPos.x * 7}, ${isLookingDown ? 3 : lookPos.y * 5})`}>
            {/* Eyes */}
            <circle cx="47" cy="52" r="8.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.2" />
            <circle cx="65" cy="52" r="8.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.2" />

            {/* UNIFIED EYE REACTIONS */}
            {isError ? (
              <>
                {/* Wrong password: Dizzy / Shocked X eyes */}
                <text x="42" y="57" fontSize="12" fontWeight="bold" fill="#0F172A">✕</text>
                <text x="60" y="57" fontSize="12" fontWeight="bold" fill="#0F172A">✕</text>
              </>
            ) : isSuccess ? (
              <>
                {/* Right password: Joyful ^ ^ crescent eyes */}
                <path d="M 42,53 Q 47,45 52,53" stroke="#0F172A" strokeWidth="2.8" fill="none" strokeLinecap="round" />
                <path d="M 60,53 Q 65,45 70,53" stroke="#0F172A" strokeWidth="2.8" fill="none" strokeLinecap="round" />
              </>
            ) : isEyesClosed ? (
              <>
                {/* Eye button open / password revealed: Closes eyes tight! */}
                <path d="M 42,52 Q 47,47 52,52" stroke="#0F172A" strokeWidth="2.6" fill="none" strokeLinecap="round" />
                <path d="M 60,52 Q 65,47 70,52" stroke="#0F172A" strokeWidth="2.6" fill="none" strokeLinecap="round" />
              </>
            ) : isLookingDown ? (
              <>
                {/* Eyes open looking down at input! */}
                <circle cx="47" cy={52 + 5} r="3.6" fill="#0F172A" />
                <circle cx={47 - 1} cy={52 + 5 - 1} r="1" fill="#FFFFFF" />
                <circle cx="65" cy={52 + 5} r="3.6" fill="#0F172A" />
                <circle cx={65 - 1} cy={52 + 5 - 1} r="1" fill="#FFFFFF" />
              </>
            ) : isBlinking ? (
              <>
                <line x1="42" y1="52" x2="52" y2="52" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="60" y1="52" x2="70" y2="52" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
              </>
            ) : (
              <>
                {/* Normal: Smoothly follows cursor everywhere */}
                <circle cx={47 + lookPos.x * 4.5} cy={52 + lookPos.y * 4} r="3.8" fill="#0F172A" />
                <circle cx={47 + lookPos.x * 4.5 - 1} cy={52 + lookPos.y * 4 - 1} r="1.1" fill="#FFFFFF" />

                <circle cx={65 + lookPos.x * 4.5} cy={52 + lookPos.y * 4} r="3.8" fill="#0F172A" />
                <circle cx={65 + lookPos.x * 4.5 - 1} cy={52 + lookPos.y * 4 - 1} r="1.1" fill="#FFFFFF" />
              </>
            )}

            {/* UNIFIED MOUTH REACTIONS */}
            {isError ? (
              <path d="M 49,70 Q 56,63 63,70" stroke="#0F172A" strokeWidth="2.6" fill="none" strokeLinecap="round" />
            ) : isSuccess ? (
              <g>
                <path d="M 46,64 Q 56,77 66,64 Z" fill="#991B1B" stroke="#0F172A" strokeWidth="1.8" />
                <path d="M 48,64 Q 56,68 64,64 L 64,67 Q 56,70 48,67 Z" fill="#FFFFFF" />
              </g>
            ) : isEyesClosed ? (
              <line x1="51" y1="67" x2="61" y2="67" stroke="#78350F" strokeWidth="2.2" strokeLinecap="round" />
            ) : isLookingDown ? (
              <ellipse cx="56" cy="67" rx="3.5" ry="4" fill="#78350F" />
            ) : (
              <circle cx="56" cy="67" r="2.8" fill="#78350F" />
            )}
          </g>
        </motion.g>

        {/* ═════════════════════════════════════════════════════════════ */}
        {/* MASCOT 2: BLUE SPHERE (SECOND IN LOGO)                        */}
        {/* ═════════════════════════════════════════════════════════════ */}
        <motion.g
          animate={
            isError
              ? errorHeadShake
              : isSuccess
              ? { y: [0, -28, 0, -12, 0] }
              : isLookingDown
              ? { y: 5, rotate: -2 }
              : {
                  x: lookPos.x * 16,
                  y: lookPos.y * 8,
                  rotate: lookPos.x * 12,
                }
          }
          transition={
            isError
              ? { duration: 1.5, ease: 'easeInOut' }
              : isSuccess
              ? { duration: 0.85, ease: 'easeInOut', delay: 0.06 }
              : {
                  type: 'spring',
                  stiffness: 250,
                  damping: 18,
                }
          }
          style={{ transformOrigin: '113px 145px' }}
        >
          {/* Blue Legs */}
          <line x1="106" y1="92" x2="106" y2="145" stroke="#1D4ED8" strokeWidth="6.5" strokeLinecap="round" />
          <line x1="120" y1="92" x2="120" y2="145" stroke="#1D4ED8" strokeWidth="6.5" strokeLinecap="round" />

          {/* Round Sphere Body */}
          <circle cx="113" cy="74" r="27" fill="url(#gBlue)" />

          {/* Gloss Highlight */}
          <path
            d="M 100,60 C 105,53 120,53 126,60"
            stroke="#93C5FD"
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.75"
          />

          {/* Face Group */}
          <g transform={`translate(${isLookingDown ? 0 : lookPos.x * 8}, ${isLookingDown ? 3 : lookPos.y * 6})`}>
            {/* Eyes */}
            <circle cx="106" cy="69" r="8.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.2" />
            <circle cx="122" cy="69" r="8.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.2" />

            {/* UNIFIED EYE REACTIONS */}
            {isError ? (
              <>
                <text x="101" y="74" fontSize="12" fontWeight="bold" fill="#0F172A">✕</text>
                <text x="117" y="74" fontSize="12" fontWeight="bold" fill="#0F172A">✕</text>
              </>
            ) : isSuccess ? (
              <>
                <path d="M 101,70 Q 106,62 111,70" stroke="#0F172A" strokeWidth="2.8" fill="none" strokeLinecap="round" />
                <path d="M 117,70 Q 122,62 127,70" stroke="#0F172A" strokeWidth="2.8" fill="none" strokeLinecap="round" />
              </>
            ) : isEyesClosed ? (
              <>
                <path d="M 101,69 Q 106,64 111,69" stroke="#0F172A" strokeWidth="2.6" fill="none" strokeLinecap="round" />
                <path d="M 117,69 Q 122,64 127,69" stroke="#0F172A" strokeWidth="2.6" fill="none" strokeLinecap="round" />
              </>
            ) : isLookingDown ? (
              <>
                <circle cx="106" cy={69 + 5} r="3.4" fill="#0F172A" />
                <circle cx={106 - 0.8} cy={69 + 5 - 0.8} r="1" fill="#FFFFFF" />
                <circle cx="122" cy={69 + 5} r="3.4" fill="#0F172A" />
                <circle cx={122 - 0.8} cy={69 + 5 - 0.8} r="1" fill="#FFFFFF" />
              </>
            ) : isBlinking ? (
              <>
                <line x1="101" y1="69" x2="111" y2="69" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="117" y1="69" x2="127" y2="69" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx={106 + lookPos.x * 4.5} cy={69 + lookPos.y * 4} r="3.6" fill="#0F172A" />
                <circle cx={106 + lookPos.x * 4.5 - 0.9} cy={69 + lookPos.y * 4 - 0.9} r="1.1" fill="#FFFFFF" />

                <circle cx={122 + lookPos.x * 4.5} cy={69 + lookPos.y * 4} r="3.6" fill="#0F172A" />
                <circle cx={122 + lookPos.x * 4.5 - 0.9} cy={69 + lookPos.y * 4 - 0.9} r="1.1" fill="#FFFFFF" />
              </>
            )}

            {/* UNIFIED MOUTH REACTIONS */}
            {isError ? (
              <ellipse cx="114" cy="84" rx="4" ry="5.5" fill="#1E3A8A" />
            ) : isSuccess ? (
              <g>
                <path d="M 106,80 Q 114,92 122,80 Z" fill="#1E3A8A" stroke="#0F172A" strokeWidth="1.6" />
                <path d="M 108,80 Q 114,84 120,80 L 120,83 Q 114,86 108,83 Z" fill="#FFFFFF" />
              </g>
            ) : isEyesClosed ? (
              <line x1="110" y1="83" x2="118" y2="83" stroke="#1E3A8A" strokeWidth="2" strokeLinecap="round" />
            ) : isLookingDown ? (
              <ellipse cx="114" cy="83" rx="3.2" ry="3.8" fill="#1E3A8A" />
            ) : (
              <g>
                <ellipse cx="114" cy="83" rx="3.6" ry="3.6" fill="#1E3A8A" />
                <rect x="112.5" y="80.5" width="3" height="2.2" rx="0.5" fill="#FFFFFF" />
              </g>
            )}
          </g>
        </motion.g>

        {/* ═════════════════════════════════════════════════════════════ */}
        {/* MASCOT 3: GREEN CLOUD (THIRD IN LOGO)                         */}
        {/* ═════════════════════════════════════════════════════════════ */}
        <motion.g
          animate={
            isError
              ? errorHeadShake
              : isSuccess
              ? { y: [0, -24, 0, -11, 0] }
              : isLookingDown
              ? { y: 4, rotate: 2 }
              : {
                  x: lookPos.x * 14,
                  y: lookPos.y * 7,
                  rotate: -lookPos.x * 6,
                }
          }
          transition={
            isError
              ? { duration: 1.5, ease: 'easeInOut' }
              : isSuccess
              ? { duration: 0.85, ease: 'easeInOut', delay: 0.12 }
              : {
                  type: 'spring',
                  stiffness: 230,
                  damping: 20,
                }
          }
          style={{ transformOrigin: '182px 145px' }}
        >
          {/* Green Legs */}
          <line x1="172" y1="120" x2="172" y2="145" stroke="#16A34A" strokeWidth="7" strokeLinecap="round" />
          <line x1="192" y1="120" x2="192" y2="145" stroke="#16A34A" strokeWidth="7" strokeLinecap="round" />

          {/* Cloud Scalloped Body */}
          <g>
            <circle cx="182" cy="90" r="33" fill="url(#gGreen)" />
            <circle cx="157" cy="82" r="13" fill="url(#gGreen)" />
            <circle cx="159" cy="105" r="12" fill="url(#gGreen)" />
            <circle cx="207" cy="82" r="13" fill="url(#gGreen)" />
            <circle cx="205" cy="105" r="12" fill="url(#gGreen)" />
            <circle cx="182" cy="62" r="14" fill="url(#gGreen)" />
          </g>

          {/* Rosy Blush Cheeks */}
          <circle cx="162" cy="96" r="5.5" fill="#F472B6" opacity="0.45" />
          <circle cx="202" cy="96" r="5.5" fill="#F472B6" opacity="0.45" />

          {/* Face Group */}
          <g transform={`translate(${isLookingDown ? 0 : lookPos.x * 7}, ${isLookingDown ? 3 : lookPos.y * 5})`}>
            {/* Eyes */}
            <circle cx="173" cy="86" r="10" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.2" />
            <circle cx="193" cy="86" r="10" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.2" />

            {/* UNIFIED EYE REACTIONS */}
            {isError ? (
              <>
                <text x="168" y="91" fontSize="13" fontWeight="bold" fill="#0F172A">✕</text>
                <text x="188" y="91" fontSize="13" fontWeight="bold" fill="#0F172A">✕</text>
              </>
            ) : isSuccess ? (
              <>
                <path d="M 167,87 Q 173,78 179,87" stroke="#0F172A" strokeWidth="2.8" fill="none" strokeLinecap="round" />
                <path d="M 187,87 Q 193,78 199,87" stroke="#0F172A" strokeWidth="2.8" fill="none" strokeLinecap="round" />
              </>
            ) : isEyesClosed ? (
              <>
                <path d="M 167,86 Q 173,81 179,86" stroke="#0F172A" strokeWidth="2.6" fill="none" strokeLinecap="round" />
                <path d="M 187,86 Q 193,81 199,86" stroke="#0F172A" strokeWidth="2.6" fill="none" strokeLinecap="round" />
              </>
            ) : isLookingDown ? (
              <>
                <circle cx="173" cy={86 + 5.5} r="4" fill="#0F172A" />
                <circle cx={173 - 1} cy={86 + 5.5 - 1} r="1.1" fill="#FFFFFF" />
                <circle cx="193" cy={86 + 5.5} r="4" fill="#0F172A" />
                <circle cx={193 - 1} cy={86 + 5.5 - 1} r="1.1" fill="#FFFFFF" />
              </>
            ) : isBlinking ? (
              <>
                <line x1="167" y1="86" x2="179" y2="86" stroke="#0F172A" strokeWidth="2.4" strokeLinecap="round" />
                <line x1="187" y1="86" x2="199" y2="86" stroke="#0F172A" strokeWidth="2.4" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx={173 + lookPos.x * 5} cy={86 + lookPos.y * 4} r="4.2" fill="#0F172A" />
                <circle cx={173 + lookPos.x * 5 - 1} cy={86 + lookPos.y * 4 - 1} r="1.2" fill="#FFFFFF" />

                <circle cx={193 + lookPos.x * 5} cy={86 + lookPos.y * 4} r="4.2" fill="#0F172A" />
                <circle cx={193 + lookPos.x * 5 - 1} cy={86 + lookPos.y * 4 - 1} r="1.2" fill="#FFFFFF" />
              </>
            )}

            {/* UNIFIED MOUTH REACTIONS */}
            {isError ? (
              <path d="M 176,102 Q 183,95 190,102" stroke="#064E3B" strokeWidth="2.6" fill="none" strokeLinecap="round" />
            ) : isSuccess ? (
              <g>
                <path d="M 174,97 Q 183,111 192,97 Z" fill="#064E3B" stroke="#0F172A" strokeWidth="1.8" />
                <path d="M 176,97 Q 183,101 190,97 L 190,100 Q 183,103 176,100 Z" fill="#FFFFFF" />
              </g>
            ) : isEyesClosed ? (
              <line x1="178" y1="101" x2="188" y2="101" stroke="#064E3B" strokeWidth="2.2" strokeLinecap="round" />
            ) : isLookingDown ? (
              <ellipse cx="183" cy="101" rx="3.5" ry="4.2" fill="#064E3B" />
            ) : (
              <circle cx="183" cy="101" r="3.2" fill="#064E3B" />
            )}
          </g>
        </motion.g>

        {/* ═════════════════════════════════════════════════════════════ */}
        {/* MASCOT 4: PINK T-PILL (FOURTH IN LOGO)                        */}
        {/* ═════════════════════════════════════════════════════════════ */}
        <motion.g
          animate={
            isError
              ? errorHeadShake
              : isSuccess
              ? { y: [0, -20, 0, -9, 0] }
              : isLookingDown
              ? { y: 3, rotate: -2 }
              : {
                  x: lookPos.x * 12,
                  y: lookPos.y * 6,
                  rotate: -lookPos.x * 8,
                }
          }
          transition={
            isError
              ? { duration: 1.5, ease: 'easeInOut' }
              : isSuccess
              ? { duration: 0.85, ease: 'easeInOut', delay: 0.18 }
              : {
                  type: 'spring',
                  stiffness: 220,
                  damping: 20,
                }
          }
          style={{ transformOrigin: '282px 145px' }}
        >
          {/* Vertical Pill Column */}
          <path
            d="M 252,145 L 252,44 C 252,36 258,30 266,30 L 298,30 C 306,30 312,36 312,44 L 312,145 Z"
            fill="url(#gPink)"
          />
          {/* T-Top Crossbar */}
          <rect
            x="240"
            y="28"
            width="84"
            height="25"
            rx="12.5"
            fill="url(#gPink)"
          />
          {/* Top highlight */}
          <path
            d="M 248,34 L 316,34"
            stroke="#FFE4E6"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.65"
          />

          {/* Face Group */}
          <g transform={`translate(${isLookingDown ? 0 : lookPos.x * 8}, ${isLookingDown ? 3 : lookPos.y * 5})`}>
            {/* Eyes */}
            <circle cx="270" cy="22" r="11" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.4" />
            <circle cx="294" cy="22" r="11" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.4" />

            {/* UNIFIED EYE REACTIONS */}
            {isError ? (
              <>
                <text x="264" y="27" fontSize="13" fontWeight="bold" fill="#0F172A">✕</text>
                <text x="288" y="27" fontSize="13" fontWeight="bold" fill="#0F172A">✕</text>
              </>
            ) : isSuccess ? (
              <>
                <path d="M 264,23 Q 270,14 276,23" stroke="#0F172A" strokeWidth="3" fill="none" strokeLinecap="round" />
                <path d="M 288,23 Q 294,14 300,23" stroke="#0F172A" strokeWidth="3" fill="none" strokeLinecap="round" />
              </>
            ) : isEyesClosed ? (
              <>
                <path d="M 264,22 Q 270,17 276,22" stroke="#0F172A" strokeWidth="2.8" fill="none" strokeLinecap="round" />
                <path d="M 288,22 Q 294,17 300,22" stroke="#0F172A" strokeWidth="2.8" fill="none" strokeLinecap="round" />
              </>
            ) : isLookingDown ? (
              <>
                <circle cx="270" cy={22 + 6} r="4.2" fill="#0F172A" />
                <circle cx={270 - 1} cy={22 + 6 - 1} r="1.1" fill="#FFFFFF" />
                <circle cx="294" cy={22 + 6} r="4.2" fill="#0F172A" />
                <circle cx={294 - 1} cy={22 + 6 - 1} r="1.1" fill="#FFFFFF" />
              </>
            ) : isBlinking ? (
              <>
                <line x1="264" y1="22" x2="276" y2="22" stroke="#0F172A" strokeWidth="2.6" strokeLinecap="round" />
                <line x1="288" y1="22" x2="300" y2="22" stroke="#0F172A" strokeWidth="2.6" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx={270 + lookPos.x * 5.5} cy={22 + lookPos.y * 4} r="4.6" fill="#0F172A" />
                <circle cx={270 + lookPos.x * 5.5 - 1.2} cy={22 + lookPos.y * 4 - 1.2} r="1.3" fill="#FFFFFF" />

                <circle cx={294 + lookPos.x * 5.5} cy={22 + lookPos.y * 4} r="4.6" fill="#0F172A" />
                <circle cx={294 + lookPos.x * 5.5 - 1.2} cy={22 + lookPos.y * 4 - 1.2} r="1.3" fill="#FFFFFF" />
              </>
            )}

            {/* UNIFIED MOUTH REACTIONS */}
            {isError ? (
              <path d="M 275,44 Q 282,37 289,44" stroke="#881337" strokeWidth="2.8" fill="none" strokeLinecap="round" />
            ) : isSuccess ? (
              <g>
                <path d="M 272,39 Q 282,53 292,39 Z" fill="#881337" stroke="#0F172A" strokeWidth="1.8" />
                <path d="M 274,39 Q 282,43 290,39 L 290,43 Q 282,46 274,43 Z" fill="#FFFFFF" />
              </g>
            ) : isEyesClosed ? (
              <line x1="277" y1="43" x2="287" y2="43" stroke="#881337" strokeWidth="2.4" strokeLinecap="round" />
            ) : isLookingDown ? (
              <ellipse cx="282" cy="43" rx="4" ry="5" fill="#881337" />
            ) : (
              <ellipse cx="282" cy="43" rx="4.5" ry="5.5" fill="#881337" />
            )}
          </g>
        </motion.g>
      </svg>
    </div>
  );
};

export default BrandQuadMascots;
