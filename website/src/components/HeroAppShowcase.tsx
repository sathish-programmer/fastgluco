import React from 'react';

const Phone: React.FC<{ src: string; alt: string; className: string }> = ({ src, alt, className }) => (
  <div className={`absolute bg-ink rounded-[40px] sm:rounded-[46px] p-[7px] sm:p-[8px] shadow-[0_40px_80px_-30px_rgba(30,64,130,0.45)] ${className}`}>
    <img src={src} alt={alt} width={640} height={1405} className="block w-full h-auto rounded-[33px] sm:rounded-[38px]" />
  </div>
);

/** Three real app screens rising out of the hero. The side phones sit behind and run off small screens. */
export const HeroAppShowcase: React.FC = () => (
  <div className="relative w-full h-[400px] sm:h-[500px] overflow-hidden select-none">
    <Phone
      src="/app/cancer-care.jpg"
      alt="Glucose curve for the day in the app"
      className="w-[210px] sm:w-[262px] top-[84px] sm:top-[110px] left-1/2 -translate-x-[calc(50%+172px)] sm:-translate-x-[calc(50%+262px)] lg:-translate-x-[calc(50%+318px)]"
    />
    <Phone
      src="/app/book-appointment.jpg"
      alt="Booking a video consultation with a specialist in the app"
      className="w-[210px] sm:w-[262px] top-[84px] sm:top-[110px] left-1/2 -translate-x-[calc(50%-172px)] sm:-translate-x-[calc(50%-262px)] lg:-translate-x-[calc(50%-318px)]"
    />
    <Phone
      src="/app/cellular-balance.jpg"
      alt="Cellular Balance home screen comparing daily damage and repair"
      className="w-[248px] sm:w-[306px] top-2 left-1/2 -translate-x-1/2"
    />
  </div>
);
