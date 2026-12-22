import PixelMap from '../map/PixelMap.jsx';

/** Every level is drawn from its bundled top-down art in its own pixel space; positions come from the map calibration. */
export default function LevelMapSlot(props) {
  return <PixelMap {...props} />;
}
