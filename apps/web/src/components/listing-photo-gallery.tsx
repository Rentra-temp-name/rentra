"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import type { ListingDetailData } from "@/components/listing-detail";

type Props = {
  photos: ListingDetailData["photos"];
  fallbackPhoto: string | null;
};

export function ListingPhotoGallery({ photos, fallbackPhoto }: Props) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [failedPhotoUrls, setFailedPhotoUrls] = useState<Set<string>>(() => new Set());
  const selectedIndex = photos.length ? activeIndex % photos.length : 0;
  const activePhoto = photos[selectedIndex]?.original_url ?? fallbackPhoto;
  const activePhotoFailed = Boolean(activePhoto && failedPhotoUrls.has(activePhoto));
  const hasMultiplePhotos = photos.length > 1;

  useEffect(() => {
    if (!isGalleryOpen) return;
    const scrollY = window.scrollY;
    const body = document.body;
    const previous = {
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.width = "100%";
    body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsGalleryOpen(false);
      if (event.key === "ArrowLeft" && photos.length > 1) setActiveIndex((current) => (current - 1 + photos.length) % photos.length);
      if (event.key === "ArrowRight" && photos.length > 1) setActiveIndex((current) => (current + 1) % photos.length);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.width = previous.width;
      body.style.overflow = previous.overflow;
      window.scrollTo(0, scrollY);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isGalleryOpen, photos.length]);

  function moveBy(offset: number) {
    setActiveIndex((current) => (current + offset + photos.length) % photos.length);
  }

  return (
    <div className="listing-photo-gallery">
      <div className="listing-photo-gallery__frame">
        {activePhoto && !activePhotoFailed ? <button className="listing-photo-gallery__open" type="button" aria-label="Open listing photo gallery" onClick={() => setIsGalleryOpen(true)}><img className="listing-photo-gallery__image" src={activePhoto} alt="" onError={() => setFailedPhotoUrls((current) => new Set(current).add(activePhoto))} /></button> : <div className="listing-photo-gallery__empty" role="img" aria-label="Listing photo unavailable">Photos unavailable</div>}
        <div className="listing-photo-gallery__top-actions">
          <button className="listing-photo-gallery__see-all" type="button" onClick={() => setIsGalleryOpen(true)}>
            <span>See all</span>
          </button>
          <button className="listing-photo-gallery__enlarge" type="button" aria-label="Enlarge photos" onClick={() => setIsGalleryOpen(true)}>
            <Maximize2 size={18} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
        {hasMultiplePhotos ? (
          <>
            <button className="listing-photo-gallery__arrow listing-photo-gallery__arrow--previous" type="button" aria-label="Previous photo" onClick={() => moveBy(-1)}>
              <ChevronLeft size={21} aria-hidden="true" />
            </button>
            <button className="listing-photo-gallery__arrow listing-photo-gallery__arrow--next" type="button" aria-label="Next photo" onClick={() => moveBy(1)}>
              <ChevronRight size={21} aria-hidden="true" />
            </button>
          </>
        ) : null}
      </div>
      <div className="listing-photo-gallery__dots" aria-label={`${selectedIndex + 1} of ${Math.max(photos.length, 1)} photos`}>
        {photos.length > 1
          ? photos.map((photo, index) => (
              <button
                key={photo.id}
                type="button"
                className={`listing-photo-gallery__dot${index === selectedIndex ? " is-active" : ""}`}
                aria-label={`Show photo ${index + 1}`}
                aria-current={index === selectedIndex ? "true" : undefined}
                onClick={() => setActiveIndex(index)}
              />
            ))
          : <span className="listing-photo-gallery__dot is-active" />}
      </div>
      {isGalleryOpen && activePhoto && !activePhotoFailed ? createPortal((
        <div className="listing-photo-gallery__overlay" role="dialog" aria-modal="true" aria-label="Listing photos" onClick={() => setIsGalleryOpen(false)}>
          <button className="listing-photo-gallery__close" type="button" aria-label="Close gallery" onClick={() => setIsGalleryOpen(false)}>
            <X size={22} aria-hidden="true" />
          </button>
          <img className="listing-photo-gallery__overlay-image" src={activePhoto} alt="Listing property" onClick={(event) => event.stopPropagation()} />
          {hasMultiplePhotos ? (
            <>
              <button className="listing-photo-gallery__arrow listing-photo-gallery__arrow--previous" type="button" aria-label="Previous photo" onClick={(event) => { event.stopPropagation(); moveBy(-1); }}>
                <ChevronLeft size={24} aria-hidden="true" />
              </button>
              <button className="listing-photo-gallery__arrow listing-photo-gallery__arrow--next" type="button" aria-label="Next photo" onClick={(event) => { event.stopPropagation(); moveBy(1); }}>
                <ChevronRight size={24} aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>
      ), document.body) : null}
    </div>
  );
}
