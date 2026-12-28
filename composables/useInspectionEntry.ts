import { ref, watch } from 'vue';
import type {
  InspectionComponentType,
  InspectionItemCategory,
} from '~/types/inspection';

export interface EquipmentDetails {
  equipmentType: string;
  equipmentName: string;
  equipmentModel: string;
  equipmentSerialNumber: string;
}

export interface InspectionItem {
  inspectionItemId: string;
  inspectionItem: string;
  inspectionItemDescription: string | null;
  inspectionItemCategory: InspectionItemCategory;
  inspectionComponentType: InspectionComponentType | null;
  suffix: string | null;
  min: number | null;
  max: number | null;
  lowerLimit: number | null;
  upperLimit: number | null;
}

/**
 * 点検フォームのうち、選択中の機器にひもづく入力をまとめて持つ。
 * 院内IDが変わると、前の機器の情報・点検項目・点検結果・備考をすべて消す。
 */
export const useInspectionEntry = () => {
  const inputEquipmentId = ref('');
  const equipment = ref<EquipmentDetails | null>(null);
  const inspectionItems = ref<InspectionItem[] | null>(null);
  const inputResult = ref<Record<string, any>>({});
  const inputNotes = ref<Record<string, { notes: string }>>({});
  const disabled = ref(true);

  const clearEntry = () => {
    equipment.value = null;
    inspectionItems.value = null;
    inputResult.value = {};
    inputNotes.value = {};
    disabled.value = true;
  };

  // 同じ機器を読み取り直しただけのときは値が変わらないため、入力は残る。
  // 院内IDと入力の組がずれる瞬間を作らないよう、変更と同時に消す
  watch(inputEquipmentId, clearEntry, { flush: 'sync' });

  /**
   * 今の院内IDを覚えておき、あとで同じ機器のままかを調べる関数を返す。
   * 応答を待つ間に機器が切り替わった場合に、古い応答を捨てるために使う
   */
  const trackEquipment = () => {
    const trackedId = inputEquipmentId.value;
    return () => inputEquipmentId.value === trackedId;
  };

  return {
    inputEquipmentId,
    equipment,
    inspectionItems,
    inputResult,
    inputNotes,
    disabled,
    clearEntry,
    trackEquipment,
  };
};
