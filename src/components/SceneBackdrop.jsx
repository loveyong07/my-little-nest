import { MOBILE_QUERY } from "../constants/media-queries.js";
import { sceneAssetData } from "../routes/scene-assets.js";

export function SceneBackdrop({ page }) {
  const scene = sceneAssetData(page);
  return (
    <div className="site-scene-layer" aria-hidden="true">
      <picture>
        {scene.phone && (
          <>
            <source media={MOBILE_QUERY} srcSet={scene.phone.webp} type="image/webp" />
            <source media={MOBILE_QUERY} srcSet={scene.phone.jpeg} type="image/jpeg" />
          </>
        )}
        <source srcSet={scene.desktop.webp} type="image/webp" />
        <img
          className="site-scene-img"
          src={scene.desktop.jpeg}
          alt=""
          decoding="async"
          fetchPriority="high"
          draggable="false"
        />
      </picture>
    </div>
  );
}
