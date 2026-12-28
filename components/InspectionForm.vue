<template>
  <v-form>
    <v-card
      class="mt-4"
      :loading="loading"
      prepend-icon="mdi-text-search-variant"
      title="基本情報"
    >
      <v-divider></v-divider>
      <v-card-text>
        <v-date-input
          label="点検日を選択してください。"
          v-model="date"
          variant="underlined"
          :rules="[rules.required]"
        ></v-date-input>
        <v-select
          label="点検者を選択してください。"
          :items="users"
          prepend-icon="mdi-human-greeting-variant"
          variant="underlined"
          :rules="[rules.required]"
          v-model="userName"
          item-title="name"
          item-text="name"
        ></v-select>
        <v-autocomplete
          label="院内IDを入力してください。"
          prepend-icon="mdi-barcode-scan"
          variant="underlined"
          hint="院内IDは機器に貼られているバーコードのIDです。"
          :rules="[rules.idreg]"
          v-model="inputEquipmentId"
          @update:modelValue="fetchEquipmentDetails"
          @click:prepend="dialog = true"
          :items="equipmentIdItems"
          no-data-text="該当データがありません。機器台帳から登録してください。"
        ></v-autocomplete>
        <v-dialog v-model="dialog" width="auto">
          <v-card
            max-width="400"
            prepend-icon="mdi-barcode-scan"
            title="院内IDをスキャンしてください。"
          >
            <v-divider></v-divider>
            <v-card-text>
              <p>院内IDのバーコードをスキャンしてください。</p>
              <p class="mt-4 text-caption">
                ※読み込めない場合、ピントが合う位置までゆっくり前後させてください。
              </p>
              {{ inputEquipmentId }}
              <QrcodeStream
                @detect="onDetect"
                :formats="['qr_code', 'linear_codes']"
              />
            </v-card-text>
            <v-divider></v-divider>
            <v-card-actions
              ><v-btn
                @click="
                  {
                    fetchEquipmentDetails();
                  }
                "
                variant="tonal"
                color="info"
                >点検を開始する</v-btn
              ></v-card-actions
            >
          </v-card>
        </v-dialog>

        <div v-if="equipment">
          <v-list lines="one" class="ml-5">
            <v-list-item
              title="機器種別"
              :subtitle="equipment.equipmentType"
            ></v-list-item>
            <v-list-item
              title="機器名"
              :subtitle="equipment.equipmentName"
            ></v-list-item>
            <v-list-item
              title="型番"
              :subtitle="equipment.equipmentModel"
            ></v-list-item>
            <v-list-item
              title="シリアル番号"
              :subtitle="equipment.equipmentSerialNumber"
            ></v-list-item>
          </v-list>
          <p class="text-right">上記内容で間違いありませんか？</p>
        </div>
      </v-card-text>
      <v-card-actions>
        <v-btn
          text="閉じる"
          @click="formDataReset()"
          color="grey-darken-4"
          variant="plain"
        ></v-btn>
        <v-spacer></v-spacer>
        <v-btn
          text="点検を開始する"
          append-icon="mdi-chevron-down"
          variant="tonal"
          @click="fetchInspectionItems()"
          color="info"
          :disabled="disabled"
        ></v-btn>
      </v-card-actions>
    </v-card>

    <v-card
      v-for="(items, category) in groupedInspectionItems"
      :key="category"
      class="mt-5"
      prepend-icon="mdi-progress-wrench"
      :title="INSPECTION_ITEM_CATEGORY_LABELS[category]"
    >
      <v-divider></v-divider>
      <v-list>
        <v-list-item v-for="item in items" :key="item.inspectionItemId">
          <component
            :is="getComponent(item.inspectionComponentType)"
            :inspection-item="item.inspectionItem"
            :inspection-item-description="
              item.inspectionItemDescription ?? undefined
            "
            :suffix="item.suffix ?? undefined"
            :min="item.min"
            :max="item.max"
            :lowerLimit="Number(item.lowerLimit)"
            :upperLimit="Number(item.upperLimit)"
            v-model="inputResult[item.inspectionItemId]"
            @update:notesFieldValue="
              (value: string) =>
                handleNotesFieldValue(item.inspectionItemId, value)
            "
          ></component>
        </v-list-item>
      </v-list>
    </v-card>

    <v-card-actions v-if="inspectionItems">
      <v-btn
        text="RESET"
        @click="formDataReset()"
        color="grey-darken-4"
        variant="plain"
        class="mr-md-4"
      ></v-btn>
      <v-btn
        text="AllTrue"
        @click="setAllItemsTrue()"
        color="grey-darken-4"
        variant="plain"
      ></v-btn>
      <v-spacer></v-spacer>
      <v-btn
        class="my-5"
        color="primary"
        append-icon="mdi-checkbox-marked-circle-plus-outline"
        :loading="loading"
        variant="flat"
        @click="confirmationDialog = true"
      >
        保存する
      </v-btn>
    </v-card-actions>
    <v-dialog v-model="confirmationDialog">
      <v-card title="保存確認" prepend-icon="mdi-information-outline">
        <v-divider></v-divider>
        <v-card-text
          ><p class="mb-2">「保存する」を押すと直ちに保存処理が行われます。</p>
          <p>保存処理を行なってもよろしいですか？</p></v-card-text
        >
        <v-divider></v-divider>
        <v-card-actions>
          <v-btn
            text="戻る"
            @click="confirmationDialog = false"
            color="grey-darken-4"
            variant="plain"
          ></v-btn>
          <v-spacer></v-spacer>
          <v-btn
            color="primary"
            append-icon="mdi-checkbox-marked-circle-plus-outline"
            variant="flat"
            @click="
              {
                (saveInspectionResults(), (confirmationDialog = false));
              }
            "
          >
            保存する
          </v-btn></v-card-actions
        >
      </v-card>
    </v-dialog>
  </v-form>
</template>

<script setup lang="ts">
import { format } from 'date-fns';
import InspectionCustomCheck from '../components/Ui/InspectionCustomCheck.vue';
import InspectionCustomDate from '../components/Ui/InspectionCustomDate.vue';
import InspectionCustomNumber from '../components/Ui/InspectionCustomNumber.vue';
import type {
  EquipmentDetails,
  InspectionItem,
} from '../composables/useInspectionEntry';
import type {
  InspectionComponentType,
  InspectionItemCategory,
  InspectionType,
} from '../types/inspection';

// Props
const props = defineProps({
  tabIndex: Number,
  users: {
    type: Array as PropType<{ id: string; name: string }[]>,
    required: true,
  },
  inspectionType: String as PropType<InspectionType>,
  suffix: String,
  min: Number,
  max: Number,
  lowerLimit: Number,
  upperLimit: Number,
});

const Alert = defineEmits(['alert']);

// Reactive references
const {
  inputEquipmentId,
  equipment,
  inspectionItems,
  inputResult,
  inputNotes,
  disabled,
  clearEntry,
  trackEquipment,
} = useInspectionEntry();
const userName = ref(props.users[0].name);
const loading = ref(false);
const confirmationDialog = ref(false);

//点検日取得
const date = ref(new Date());
const getInspectionDate = () => date.value.toISOString();

// Form validation rules
const rules = {
  required: (value: string) => !!value || '入力必須項目です。',
  idreg: (value: string) =>
    (!!value && /^[a-zA-Z0-9-]+$/.test(value)) ||
    '半角英数字とハイフンのみ使用できます。',
};

//バーコードリーダー機能
//機能変更予定
import { QrcodeStream } from 'vue-qrcode-reader';

const dialog = ref(false);
const onDetect = (detectedCodes: any[]) => {
  inputEquipmentId.value = detectedCodes[0].rawValue;
  fetchEquipmentDetails();
  dialog.value = false;
};

//機器IDのオートコンプリート
const equipmentIdItems = ref<string[]>([]);
const fetchEquipmentIdItems = async () => {
  loading.value = true;
  try {
    const response = await $fetch<{ items: string[] }>('/api/v2/equipment/ids');
    equipmentIdItems.value = response.items;
  } catch (error) {
    Alert(
      'alert',
      getApiErrorMessage(error, '機器IDの取得に失敗しました。'),
      'error',
    );
    console.error('[InspectionForm] Error fetching equipment ID items:', error);
  } finally {
    loading.value = false;
  }
};

// APIから機器情報を取得する関数
const fetchEquipmentDetails = async () => {
  // 院内IDを消したとき
  if (!inputEquipmentId.value) return;

  const isSameEquipment = trackEquipment();
  loading.value = true;
  try {
    const response = await $fetch<EquipmentDetails>(
      `/api/v2/equipment/id/${encodeURIComponent(inputEquipmentId.value)}`,
    );
    if (!isSameEquipment()) return;
    equipment.value = response || null;
    disabled.value = false;
  } catch (error) {
    if (!isSameEquipment()) return;
    Alert(
      'alert',
      getApiErrorMessage(
        error,
        '機器が見つかりません。正しい院内IDを入力してください。',
      ),
      'error',
    );
    console.error('[InspectionForm] Error fetching equipment details:', error);
    disabled.value = true;
  } finally {
    loading.value = false;
  }
};

// APIから点検項目を取得する関数
const fetchInspectionItems = async () => {
  if (!equipment.value) {
    Alert(
      'alert',
      '先に院内IDを入力し、機器情報を取得してください。',
      'warning',
    );
    return;
  }

  const isSameEquipment = trackEquipment();
  loading.value = true;
  try {
    const response = await $fetch<{ items: InspectionItem[] }>(
      '/api/v2/inspection/items',
      {
        query: {
          equipmentModel: equipment.value?.equipmentModel,
          inspectionType: props.inspectionType,
        },
      },
    );

    if (!isSameEquipment()) return;
    if (response.items.length === 0) {
      Alert('alert', '点検項目が見つかりません。', 'error');
      return;
    }
    inspectionItems.value = response.items;
  } catch (error) {
    if (!isSameEquipment()) return;
    console.error('[InspectionForm] Error fetching inspection items:', error);
    Alert(
      'alert',
      getApiErrorMessage(error, '点検項目の取得中にエラーが発生しました。'),
      'error',
    );
  } finally {
    loading.value = false;
  }
};

// 点検項目をカテゴリごとにグループ化
const groupedInspectionItems = computed(() => {
  if (!inspectionItems.value) return {};
  return inspectionItems.value.reduce(
    (group, item) => {
      const category = item.inspectionItemCategory;
      group[category] = [...(group[category] ?? []), item];
      return group;
    },
    {} as Partial<Record<InspectionItemCategory, InspectionItem[]>>,
  );
});

//Componentの動的読み込み
const getComponent = (type: InspectionComponentType | null) => {
  switch (type) {
    case 'number':
      return InspectionCustomNumber;
    case 'check':
      return InspectionCustomCheck;
    case 'date':
      return InspectionCustomDate;
    default:
      return null; // デフォルトは null または他のコンポーネント
  }
};

//点検結果IDの生成
const generateInspectionResultId = (inspectionItemId: string) => {
  const inspectionDate = getInspectionDate().replace(/[-:T]/g, '');
  const randomNumber = Math.floor(100000 + Math.random() * 900000);
  return `${inspectionItemId}Result${inspectionDate}R${randomNumber}`;
};

//Notesの読み取り
const handleNotesFieldValue = (inspectionItemId: string, value: string) => {
  // 初期化されていない場合に備えて確認
  if (!inputNotes.value[inspectionItemId]) {
    inputNotes.value[inspectionItemId] = { notes: '' };
  }
  inputNotes.value[inspectionItemId].notes = value;
};

const setAllItemsTrue = () => {
  Object.values(groupedInspectionItems.value).forEach((items) => {
    items.forEach((item) => {
      if (item.inspectionComponentType === 'check') {
        inputResult.value[item.inspectionItemId] = true;
      }
    });
  });
};

//点検結果のデータを生成
const generateResultData = (item: InspectionItem) => {
  const inspectionResultId = generateInspectionResultId(item.inspectionItemId);

  // 点検結果を判定（OK/NG/日付/未入力）
  let result: string;
  const value = inputResult.value[item.inspectionItemId];
  if (value === true) {
    result = 'OK';
  } else if (value === undefined || value === false) {
    result = 'NG';
  } else if (value instanceof Date) {
    result = format(value, 'yyyy-MM-dd'); // Date型の場合、yyyy-MM-dd形式にフォーマット
  } else {
    result = value;
  }

  const notes = inputNotes.value[item.inspectionItemId]?.notes || '';

  // 送信するデータを整形
  return {
    resultId: inspectionResultId,
    inspectionItemId: item.inspectionItemId,
    equipmentId: inputEquipmentId.value,
    equipmentSerialNumber: equipment.value?.equipmentSerialNumber,
    result: result,
    notes: notes,
    inspectionDate: getInspectionDate(),
  };
};

// 点検結果を保存する関数
const saveInspectionResults = async () => {
  loading.value = true;
  if (!inspectionItems.value || inspectionItems.value.length === 0) {
    Alert('alert', '保存する点検項目がありません。', 'warning');
    loading.value = false;
    return;
  }
  try {
    const resultDataList = inspectionItems.value.map(generateResultData);
    await $fetch('/api/v2/inspection/results', {
      method: 'POST',
      body: { results: resultDataList },
    });
    formDataReset();
    Alert('alert', '点検結果が正常に保存されました。', 'success');
  } catch (error) {
    console.error(
      '[inspection-items-save-result]:点検結果の保存に失敗しました',
      error,
    );
    Alert(
      'alert',
      '点検結果の保存に失敗しました。再度保存してください。',
      'error',
    );
  } finally {
    loading.value = false;
  }
};

// タブごとの独立したフォームデータリセット
const formDataReset = () => {
  date.value = new Date();
  inputEquipmentId.value = '';
  clearEntry();
};
onMounted(() => {
  fetchEquipmentIdItems();
});
</script>

<style scoped></style>
