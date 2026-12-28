<template>
  <div>
    <v-card class="my-5">
      <v-card-title class="d-flex align-center">
        <h2 class="text-h6"><v-icon>mdi-history</v-icon> 点検履歴</h2>
        <v-spacer></v-spacer>
        <v-btn
          prepend-icon="mdi-table-filter"
          color="secondary"
          class="mr-4"
          @click="
            {
              ((filterCriteriaDialog = true), fetchEquipmentIdItems());
            }
          "
          >絞り込み</v-btn
        >
        <v-dialog v-model="filterCriteriaDialog" width="auto" scrollable>
          <v-card
            title="フィルター条件設定"
            prepend-icon="mdi-table-filter"
            :loading="loading"
            width="85vw"
            class="mx-auto"
          >
            <v-divider></v-divider>
            <v-card-text>
              <form>
                <v-autocomplete
                  label="院内管理ID"
                  prepend-icon="mdi-barcode-scan"
                  variant="underlined"
                  v-model="filterCriteria.equipmentId"
                  @click:prepend="scanEquipmentDialog = true"
                  clearable
                  @click:clear="filterCriteria.equipmentId = undefined"
                  :items="equipmentIdItems"
                  :loading="loading"
                  no-data-text="該当データがありません。機器台帳から登録してください。"
                ></v-autocomplete>
                <v-dialog v-model="scanEquipmentDialog" width="auto">
                  <v-card
                    max-width="400"
                    prepend-icon="mdi-barcode-scan"
                    title="院内管理IDのスキャン"
                  >
                    <v-divider></v-divider>
                    <v-card-text>
                      <p>院内管理IDのバーコードをスキャンしてください。</p>
                      <p class="mt-4 text-caption">
                        ※読み込めない場合、ピントが合う位置までゆっくり前後させてください。
                      </p>
                      {{ filterCriteria.equipmentId }}
                      <QrcodeStream
                        @detect="onDetect"
                        :formats="['qr_code', 'linear_codes']"
                      />
                    </v-card-text>
                    <v-divider></v-divider>
                    <v-card-actions
                      ><v-btn @click="scanEquipmentDialog = false"
                        >閉じる</v-btn
                      >
                      <v-spacer></v-spacer>
                    </v-card-actions>
                  </v-card>
                </v-dialog>
                <v-select
                  label="機器種別"
                  v-model="filterCriteria.equipmentType"
                  :items="equipmentTypeItems"
                  @update:focused="fetchEquipmentTypes()"
                  variant="underlined"
                  clearable
                  @click:clear="filterCriteria.equipmentType = undefined"
                ></v-select>
                <v-text-field
                  label="機器名称"
                  v-model="filterCriteria.equipmentName"
                  variant="underlined"
                  clearable
                  @click:clear="filterCriteria.equipmentName = undefined"
                ></v-text-field>
                <v-text-field
                  label="型番"
                  v-model="filterCriteria.equipmentModel"
                  variant="underlined"
                  clearable
                  @click:clear="filterCriteria.equipmentModel = undefined"
                ></v-text-field>
                <v-text-field
                  label="シリアル番号"
                  v-model="filterCriteria.equipmentSerialNumber"
                  variant="underlined"
                  clearable
                  @click:clear="
                    filterCriteria.equipmentSerialNumber = undefined
                  "
                ></v-text-field>
              </form>
            </v-card-text>
            <v-divider></v-divider>
            <v-card-actions>
              <v-btn
                text="閉じる"
                @click="filterCriteriaDialog = false"
              ></v-btn>
              <v-btn
                text="クリア"
                variant="flat"
                @click="clearFilter()"
              ></v-btn>
              <v-spacer></v-spacer>
              <v-btn
                color="primary"
                text="絞り込む"
                type="submit"
                variant="flat"
                @click="applyFilter()"
              ></v-btn>
            </v-card-actions>
          </v-card>
        </v-dialog>
        <v-btn
          :class="['mr-4', { 'btn-active': inspectionTypeFilter === 'daily' }]"
          @click="setInspectionTypeFilter('daily')"
        >
          {{ INSPECTION_TYPE_LABELS.daily }}
        </v-btn>
        <v-btn
          :class="{ 'btn-active': inspectionTypeFilter === 'periodic' }"
          @click="setInspectionTypeFilter('periodic')"
        >
          {{ INSPECTION_TYPE_LABELS.periodic }}
        </v-btn>
      </v-card-title>
      <v-data-table-server
        :headers="headers"
        :items="filteredInspectionHistoryItems"
        :items-length="totalItems"
        item-key="inspectionId"
        class="elevation-1"
        :loading="loading"
        items-per-page="10"
        :sort-by="sortBy"
        @update:options="handleUpdateOptions"
        items-per-page-text="表示件数"
        :items-per-page-options="[
          { value: 10, title: '10' },
          { value: 25, title: '25' },
          { value: 50, title: '50' },
          { value: 100, title: '100' },
          { value: 999999, title: 'All' },
        ]"
      >
        <template v-slot:item="{ item }">
          <v-dialog width="auto" scrollable>
            <template
              v-slot:activator="{ props: InspectionResultDetailActivaterProps }"
            >
              <tr
                v-bind="InspectionResultDetailActivaterProps"
                class="clickable-table-row"
                @click="
                  generateInspectionResultsDetailes(item.inspectionResults)
                "
              >
                <td>{{ item.inspectionDate }}</td>
                <td>{{ INSPECTION_TYPE_LABELS[item.inspectionType] }}</td>
                <td>{{ item.userName }}</td>
                <td>{{ item.equipmentId }}</td>
                <td>{{ item.equipmentName }}</td>
                <td>{{ item.equipmentModel }}</td>
                <td class="text-center">
                  <v-icon
                    v-if="hasInspectionStatusIcon(item.inspectionResults)"
                    color="warning"
                  >
                    mdi-progress-alert
                  </v-icon>
                  <v-icon v-else color="success">
                    mdi-checkbox-marked-circle-outline
                  </v-icon>
                </td>
              </tr></template
            >
            <template v-slot:default="{ isActive }">
              <v-card
                prepend-icon="mdi-history"
                title="点検履歴　詳細"
                width="80vw"
                :loading="loading"
              >
                <v-divider></v-divider>
                <v-card-text>
                  <div class="inspection_detail_info">
                    <h3>基本データ</h3>
                    <v-row>
                      <v-col cols="12" md="6">
                        <h4>点検日</h4>
                        <p>{{ item.inspectionDate }}</p>
                      </v-col>
                      <v-col cols="12" md="6">
                        <h4>点検者</h4>
                        <p>{{ item.userName }}</p>
                      </v-col>
                      <v-col cols="12" md="6">
                        <h4>機器名称</h4>
                        <p>{{ item.equipmentName }}</p>
                      </v-col>
                      <v-col cols="12" md="6">
                        <h4>型番</h4>
                        <p>{{ item.equipmentModel }}</p>
                      </v-col>
                      <v-col cols="12" md="6">
                        <h4>院内ID</h4>
                        <p>{{ item.equipmentId }}</p>
                      </v-col>
                      <v-col cols="12" md="6">
                        <h4>シリアルナンバー</h4>
                        <p>{{ item.equipmentSerialNumber }}</p>
                      </v-col>
                    </v-row>
                  </div>
                  <v-divider></v-divider>
                  <div
                    v-for="(label, category) in INSPECTION_ITEM_CATEGORY_LABELS"
                    :key="category"
                  >
                    <!-- 現在のカテゴリに該当するinspection_itemを抽出 -->
                    <v-card
                      v-if="filteredResultsByCategory(category).length"
                      class="my-4"
                    >
                      <v-card-title class="bg-blue-grey-lighten-5">{{
                        label
                      }}</v-card-title>
                      <v-card-text class="pa-0">
                        <v-expansion-panels>
                          <v-expansion-panel
                            v-for="item in filteredResultsByCategory(category)"
                            :key="item.inspectionItemId"
                          >
                            <v-expansion-panel-title>
                              <v-icon
                                v-if="getResultIcon(item.result.result)"
                                color="success"
                                class="mr-4"
                              >
                                mdi-checkbox-marked-circle-outline
                              </v-icon>
                              <v-icon v-else color="warning" class="mr-4">
                                mdi-progress-alert
                              </v-icon>
                              {{ item.inspectionItem }}
                            </v-expansion-panel-title>
                            <v-expansion-panel-text>
                              <p>
                                <span class="font-weight-bold">点検結果：</span
                                >{{ item.result.result }}
                                <span v-if="item.suffix">{{
                                  item.suffix
                                }}</span>
                              </p>
                              <p>
                                <span class="font-weight-bold">備考：</span
                                >{{ item.result.notes }}
                              </p>
                            </v-expansion-panel-text>
                          </v-expansion-panel>
                        </v-expansion-panels></v-card-text
                      >
                    </v-card>
                  </div>
                </v-card-text>
                <v-divider></v-divider>
                <v-card-actions>
                  <v-btn
                    text="削除する"
                    append-icon="mdi-delete-empty-outline"
                    @click="historyDeleteDialog = true"
                    variant="plain"
                    color="red-darken-3"
                  ></v-btn>
                  <v-spacer></v-spacer>
                  <v-btn
                    text="閉じる"
                    @click="isActive.value = false"
                    color="primary"
                  ></v-btn>
                </v-card-actions>
                <v-dialog v-model="historyDeleteDialog" width="auto" scrollable>
                  <v-card
                    title="削除確認"
                    prepend-icon="mdi-information-outline"
                  >
                    <v-divider></v-divider>
                    <v-card-text
                      ><p class="mb-2">
                        「削除する」を押すと直ちに削除処理が行われます。
                      </p>
                      <p class="my-4 font-weight-bold text-red-darken-3">
                        削除処理が行われたデータは、復元できません。
                      </p>
                      <p>
                        本当に削除処理を行なってもよろしいですか？
                      </p></v-card-text
                    >
                    <v-divider></v-divider>
                    <v-card-actions>
                      <v-btn
                        color="red-darken-3"
                        append-icon="mdi-delete-empty-outline"
                        @click="
                          {
                            (historyDelete(item.inspectionResults),
                              (isActive.value = false));
                          }
                        "
                        variant="plain"
                        :loading="loading"
                        :disabled="disabled"
                      >
                        削除する
                      </v-btn>
                      <v-spacer></v-spacer>
                      <v-btn
                        text="戻る"
                        @click="historyDeleteDialog = false"
                        color="primary"
                        variant="flat"
                      ></v-btn>
                    </v-card-actions>
                  </v-card>
                </v-dialog>
              </v-card> </template
          ></v-dialog>
        </template>
      </v-data-table-server>
    </v-card>
    <UiAlert
      :showAlert="showAlert"
      :alertMessage="alertMessage"
      :alertType="alertType"
      @update:showAlert="updateShowAlert"
    />
  </div>
</template>

<script setup lang="ts">
import type {
  InspectionItemCategory,
  InspectionType,
} from '~/types/inspection';

interface InspectionResult {
  resultId: string;
  result: string;
  notes: string;
}

interface InspectionHistoryItem {
  equipmentId: string;
  equipmentSerialNumber: string;
  equipmentName: string;
  equipmentModel: string;
  equipmentManufacturer: string;
  inspectionDate: string;
  userName: string;
  inspectionType: InspectionType;
  inspectionResults: Record<string, InspectionResult>;
}

interface InspectionFilterCriteria {
  equipmentId?: string;
  equipmentType?: string;
  equipmentName?: string;
  equipmentModel?: string;
  equipmentSerialNumber?: string;
}

interface SortOption {
  key: string;
  order: 'asc' | 'desc';
}

interface InspectionResultDetail {
  inspectionItem: string;
  inspectionItemId: string;
  inspectionItemDescription: string;
  inspectionItemCategory: InspectionItemCategory;
  inspectionSortNumber: number;
  suffix: string;
  result: {
    result: string;
    notes: string;
  };
}

//ユーザーデータ
const { data } = useAuth();
const sessionData = computed(() => data.value as SessionData | null);

//アラート
const alertMessage = ref('');
const alertType = ref<'success' | 'info' | 'warning' | 'error'>('info');
const showAlert = ref(false);
const updateShowAlert = (value: boolean) => {
  showAlert.value = value;
};

const headers = [
  { title: '点検日', key: 'inspectionDate', sortable: true },
  { title: '点検区分', key: 'inspectionType', sortable: true },
  { title: '点検者', key: 'userId', sortable: true },
  { title: '機器ID', key: 'equipmentId', sortable: true },
  { title: '機器名称', key: 'equipmentName', sortable: true },
  { title: '機器型番', key: 'equipmentModel', sortable: true },
  {
    title: '点検ステータス',
    key: 'inspectionStatus',
    sortable: false,
    align: 'center' as const,
  },
];

//機器種別の取得
const equipmentTypeItems = ref<string[]>([]);
const fetchEquipmentTypes = async () => {
  try {
    const response = await $fetch<{ items: string[] }>(
      '/api/v2/equipment/types',
      // 使わなくなった機器も絞り込めるように、候補に含める
      { query: { equipmentStatus: ['active', 'inactive'] } },
    );
    equipmentTypeItems.value = response.items;
  } catch (error) {
    alertMessage.value = getApiErrorMessage(
      error,
      '機器種類の取得中にエラーが発生しました。',
    );
    alertType.value = 'error';
    showAlert.value = true;
    console.error('[equipment-types]Load error:', error);
  }
};

//機器IDのオートコンプリート
const equipmentIdItems = ref<string[]>([]);
const fetchEquipmentIdItems = async () => {
  loading.value = true;
  try {
    const response = await $fetch<{ items: string[] }>(
      '/api/v2/equipment/ids',
      // 使わなくなった機器も絞り込めるように、候補に含める
      { query: { equipmentStatus: ['active', 'inactive'] } },
    );
    equipmentIdItems.value = response.items;
  } catch (error) {
    alertMessage.value = getApiErrorMessage(
      error,
      '機器IDの取得中にエラーが発生しました。',
    );
    alertType.value = 'error';
    showAlert.value = true;
    console.error('[equipment-id]Load error:', error);
  } finally {
    loading.value = false;
  }
};

//バーコードリーダー機能
//機能変更予定
import { QrcodeStream } from 'vue-qrcode-reader';

const scanEquipmentDialog = ref(false);
const onDetect = (detectedCodes: any[]) => {
  filterCriteria.equipmentId = detectedCodes[0].rawValue;
  scanEquipmentDialog.value = false;
};

//フィルター機能
const filterCriteriaDialog = ref(false);
const filterCriteria = reactive<InspectionFilterCriteria>({
  equipmentId: '',
  equipmentType: '',
  equipmentName: '',
  equipmentModel: '',
});

//フィルター実行
const applyFilter = () => {
  filterCriteriaDialog.value = false;
  loadItems(1, 10, sortBy.value, inspectionTypeFilter.value, filterCriteria);
};

const clearFilter = () => {
  for (let key in filterCriteria) {
    if (Object.hasOwn(filterCriteria, key)) {
      filterCriteria[key as keyof InspectionFilterCriteria] = undefined;
    }
  }
};

const inspectionHistoryItems = ref<InspectionHistoryItem[]>([]);
const loading = ref(true);
const disabled = ref(false);
const totalItems = ref(0);
const sortBy = ref<SortOption[]>([{ key: 'inspectionDate', order: 'desc' }]);
const loadItems = async (
  page = 1,
  itemsPerPage = 10,
  sortBy: SortOption[] = [],
  inspectionType = inspectionTypeFilter.value,
  filterCriteria: InspectionFilterCriteria = {},
) => {
  loading.value = true;
  try {
    const { sortKey, sortOrder } = getSortOptions(sortBy);
    const response = await $fetch<{
      items: InspectionHistoryItem[];
      total: number;
    }>('/api/v2/inspection/results/history', {
      method: 'POST',
      body: {
        page,
        itemsPerPage,
        sortRow: sortKey,
        sortOrder,
        inspectionType,
        filterCriteria: filterCriteria,
      },
    });
    inspectionHistoryItems.value = response.items;
    totalItems.value = response.total;
  } catch (error) {
    alertMessage.value = getApiErrorMessage(
      error,
      'データ取得中にエラーが発生しました。',
    );
    alertType.value = 'error';
    showAlert.value = true;
    console.error('[equipment-ledger]Load error:', error);
  } finally {
    loading.value = false;
  }
};

const getSortOptions = (sortBy: SortOption[]) => {
  const sortKey = sortBy.length ? sortBy[0].key : 'inspectionDate';
  const sortOrder = sortBy.length ? sortBy[0].order : 'desc';
  return { sortKey, sortOrder };
};

const handleUpdateOptions = (options: {
  page: number;
  itemsPerPage: number;
  sortBy: SortOption[];
}) => {
  if (!import.meta.client) return;
  const { page, itemsPerPage, sortBy } = options;
  loadItems(
    page,
    itemsPerPage,
    sortBy,
    inspectionTypeFilter.value,
    filterCriteria,
  );
};

// フィルタ設定メソッド
const inspectionTypeFilter = ref<InspectionType>();
const setInspectionTypeFilter = (type: InspectionType) => {
  inspectionTypeFilter.value = type;
  loadItems(1, 10, sortBy.value, inspectionTypeFilter.value, filterCriteria);
};

// inspectionTypeFilterが設定されている場合、その条件に一致する項目のみを返す
const filteredInspectionHistoryItems = computed(() => {
  if (inspectionTypeFilter.value) {
    return inspectionHistoryItems.value.filter(
      (item) => item.inspectionType === inspectionTypeFilter.value,
    );
  }
  return inspectionHistoryItems.value;
});

// 点検タイプフィルタクリアメソッド
const clearInspectionTypeFilter = () => {
  inspectionTypeFilter.value = undefined;
};

//ステータスアイコン切り替え
const hasInspectionStatusIcon = (
  inspectionResults: Record<string, InspectionResult>,
) => {
  return Object.values(inspectionResults).some(
    (item) => item.result === 'false' || item.result === 'NG',
  );
};

// inspection_itemの詳細を取得
const fetchInspectionItemDetails = async (inspectionItemIds: string[]) => {
  loading.value = true;
  try {
    const response = await $fetch<Omit<InspectionResultDetail, 'result'>[]>(
      '/api/v2/inspection/items/details',
      {
        method: 'POST',
        body: {
          inspectionItemIds: Array.isArray(inspectionItemIds)
            ? inspectionItemIds
            : [],
        },
      },
    );
    return response;
  } catch (error) {
    console.error(
      '[inspection-item-details] Error occurred while fetching inspection item details:',
      error,
    );
    alertMessage.value = getApiErrorMessage(
      error,
      '点検項目の詳細情報の取得に失敗しました。',
    );
    alertType.value = 'error';
    showAlert.value = true;
  } finally {
    loading.value = false;
  }
};

//点検内容と点検結果を紐付けオブジェクト化
const inspectionResultsDetailes = ref<Record<string, InspectionResultDetail>>(
  {},
);
const generateInspectionResultsDetailes = async (
  inspectionResults: Record<string, InspectionResult>,
) => {
  loading.value = true;
  try {
    const inspectionItemIds = Object.keys(inspectionResults);

    // inspection_itemの詳細情報を取得
    const inspectionItemsDetails =
      await fetchInspectionItemDetails(inspectionItemIds);
    if (!inspectionItemsDetails) return;

    // オブジェクトの作成。元のInspectionResultsDataの値を追加
    inspectionResultsDetailes.value = inspectionItemsDetails.reduce(
      (acc, item) => {
        const {
          inspectionItemId,
          inspectionItem,
          inspectionItemDescription,
          inspectionItemCategory,
          inspectionSortNumber,
          suffix,
        } = item;

        acc[inspectionItemId] = {
          inspectionItem,
          inspectionItemId,
          inspectionItemDescription,
          inspectionItemCategory,
          inspectionSortNumber,
          suffix,
          result: inspectionResults[inspectionItemId],
        };
        return acc;
      },
      {} as Record<string, InspectionResultDetail>,
    );
    return inspectionResultsDetailes;
  } catch (error) {
    alertMessage.value = getApiErrorMessage(
      error,
      '新しいオブジェクトの生成に失敗しました',
    );
    alertType.value = 'error';
    showAlert.value = true;
    console.error('[generateInspectionResultsDetailes()]Load error:', error);
  } finally {
    loading.value = false;
  }
};

//点検結果の詳細
const filteredResultsByCategory = (category: InspectionItemCategory) => {
  return Object.values(inspectionResultsDetailes.value)
    .filter((item) => item.inspectionItemCategory === category)
    .sort((a, b) => a.inspectionSortNumber - b.inspectionSortNumber);
};

// 結果に応じて色を設定する関数
const getResultIcon = (result: string) => {
  const numericResult = Number(result);
  switch (true) {
    case result === 'OK':
      return true;
    case result === 'NG':
      return false;
    case !isNaN(numericResult):
      return true;
    case !isNaN(new Date(result).getTime()):
      return true;
    default:
      return false;
  }
};

const historyDeleteDialog = ref(false);
const resultIdList = ref<string[]>([]);
const historyDelete = async (resultIds: Record<string, InspectionResult>) => {
  resultIdList.value = Object.values(resultIds).map((item) => item.resultId);
  loading.value = true;
  disabled.value = true;
  try {
    await $fetch('/api/v2/inspection/results', {
      method: 'DELETE',
      body: { resultIds: resultIdList.value },
    });
    alertMessage.value = '１件の点検結果を削除しました。';
    alertType.value = 'success';
    showAlert.value = true;
  } catch (error) {
    console.error('[inspection-results-delete]:Try Error', error);
    alertMessage.value = getApiErrorMessage(
      error,
      '点検結果の削除中にエラーが発生しました。',
    );
    alertType.value = 'error';
    showAlert.value = true;
  } finally {
    loading.value = false;
    disabled.value = false;
    historyDeleteDialog.value = false;
    loadItems();
  }
};
</script>

<style scoped>
.clickable-table-row {
  cursor: pointer;
}
.btn-active {
  background-color: rgb(var(--v-theme-primary));
  color: white;
}
</style>
