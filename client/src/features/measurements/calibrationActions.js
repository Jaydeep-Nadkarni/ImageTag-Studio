import { UNITS } from '@shared/schemas/constants.js';
import { promptDialog, toast } from '@/stores/uiStore.js';
import { useEditorStore } from '@/stores/editorStore.js';
import { calibrationFromPoints } from './measure.js';
import { normDistancePx } from '@/utils/coordinates.js';

/** Ask for the real-world length of a reference line and store the calibration. */
export async function runCalibrationDialog(p1, p2) {
  const st = useEditorStore.getState();
  const px = normDistancePx(p1, p2, st.image);
  const cal = st.calibration;
  const values = await promptDialog({
    title: 'Calibrate scale',
    message: `The reference line is ${px.toFixed(1)} px long. Enter its real-world length.`,
    confirmLabel: 'Apply calibration',
    fields: [
      { key: 'distance', label: 'Known distance', type: 'number', step: 'any', min: 0, defaultValue: cal.refDistance ?? '' , placeholder: 'e.g. 25' },
      {
        key: 'unit',
        label: 'Unit',
        options: UNITS.filter((u) => u !== 'px'),
        defaultValue: cal.unit && cal.unit !== 'px' ? cal.unit : 'mm',
      },
      { key: 'precision', label: 'Decimal places', type: 'number', min: 0, step: 1, defaultValue: String(cal.precision ?? 2) },
    ],
    validate: (v) => {
      const d = parseFloat(v.distance);
      if (!(d > 0)) return 'Enter a distance greater than zero.';
      const p = parseInt(v.precision, 10);
      if (!(p >= 0 && p <= 8)) return 'Decimal places must be between 0 and 8.';
      return null;
    },
  });
  if (!values) return false;
  try {
    const next = calibrationFromPoints(p1, p2, parseFloat(values.distance), values.unit, st.image, parseInt(values.precision, 10));
    useEditorStore.getState().setCalibration(next);
    toast(`Scale set: ${next.pxPerUnit.toFixed(3)} px per ${next.unit}`, { type: 'success' });
    return true;
  } catch (err) {
    toast(err.message, { type: 'error' });
    return false;
  }
}

export function clearCalibration() {
  useEditorStore.getState().setCalibration({ pxPerUnit: null, unit: 'px', refP1: null, refP2: null, refDistance: null });
}
