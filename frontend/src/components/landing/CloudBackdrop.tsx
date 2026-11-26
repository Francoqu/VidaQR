import { useEffect, useRef } from 'react';

interface CloudBackdropProps {
  posterOnly?: boolean;
  responsivePosition?: boolean;
  onError: () => void;
}

export function CloudBackdrop({
  posterOnly = false,
  responsivePosition = false,
  onError,
}: CloudBackdropProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (posterOnly && videoRef.current) {
      videoRef.current.pause();
    }
  }, [posterOnly]);

  const posClass = responsivePosition
    ? 'object-center md:object-[center_40%]'
    : 'object-center';

  return (
    <>
      <img
        src="/hero-poster.jpg"
        alt=""
        aria-hidden="true"
        onError={onError}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          zIndex: 0,
        }}
        className={`pointer-events-none ${posClass}`}
      />
      {!posterOnly && (
        <video
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster="/hero-poster.jpg"
          aria-hidden="true"
          tabIndex={-1}
          onError={onError}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            zIndex: 1,
          }}
          className={`pointer-events-none ${posClass}`}
        >
          <source src="/hero.mp4" type="video/mp4" />
        </video>
      )}
    </>
  );
}
