import React, { useEffect, useRef } from 'react';
import { BandMemberConfig } from '../../config/members';

interface MemberFaceAvatarProps {
  member: BandMemberConfig;
  sizePx?: number;
  className?: string;
  showRing?: boolean;
}

/**
 * Renders a precision face-cropped portrait of the real OutStation member
 * from their official photo in /portraits/
 */
export const MemberFaceAvatar: React.FC<MemberFaceAvatarProps> = ({
  member,
  sizePx = 56,
  className = '',
  showRing = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = member.portraitUrl;

    img.onload = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const crop = member.faceCrop;
      const sx = Math.max(0, (crop.cx - crop.rx) * img.width);
      const sy = Math.max(0, (crop.cy - crop.ry) * img.height);
      const sw = Math.min(img.width - sx, crop.rx * 2 * img.width);
      const sh = Math.min(img.height - sy, crop.ry * 2 * img.height);

      ctx.save();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w / 2 - (showRing ? 3 : 0), 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      ctx.restore();

      if (showRing) {
        ctx.strokeStyle = member.signatureColor;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, w / 2 - 3, 0, Math.PI * 2);
        ctx.stroke();
      }
    };
  }, [member, showRing]);

  return (
    <canvas
      ref={canvasRef}
      width={sizePx * 2}
      height={sizePx * 2}
      style={{ width: sizePx, height: sizePx }}
      className={`rounded-full shrink-0 object-cover ${className}`}
    />
  );
};
