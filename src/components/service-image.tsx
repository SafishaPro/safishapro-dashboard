const DEFAULT_SERVICE_IMAGE_URL =
  "https://eu2.contabostorage.com/services/service_images/default.jpeg";
const LOCAL_SERVICE_IMAGE = "/images/service-default.jpeg";

type ServiceImageProps = {
  src?: string | null;
  alt: string;
  className?: string;
};

export function ServiceImage({ src, alt, className }: ServiceImageProps) {
  return (
    <img
      src={src?.trim() || DEFAULT_SERVICE_IMAGE_URL}
      alt={alt}
      className={className}
      loading="lazy"
      onError={(event) => {
        const image = event.currentTarget;
        if (!image.src.endsWith(LOCAL_SERVICE_IMAGE)) {
          image.src = LOCAL_SERVICE_IMAGE;
        }
      }}
    />
  );
}
