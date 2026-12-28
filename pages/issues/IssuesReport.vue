<template>
  <div>
    <v-card>
      <v-card-title class="d-flex">
        <h2 class="text-h6">
          <v-icon>mdi-chat-alert-outline</v-icon>トラブル対応報告
        </h2>
        <v-spacer></v-spacer>
        <v-btn
          prepend-icon="mdi-table-filter"
          color="secondary"
          class="mr-4"
          @click="
            {
              ((filterCriteriaDialog = true),
                fetchEquipmentIdItems(['active', 'inactive']));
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
                <v-date-input
                  label="対応日"
                  v-model="respondedDate"
                  variant="underlined"
                ></v-date-input>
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
                        @detect="onDetectFilterEquipmentId"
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
                <v-text-field
                  label="製造番号"
                  variant="underlined"
                  v-model="filterCriteria.equipmentSerialNumber"
                  prepend-icon="mdi-numeric"
                ></v-text-field>
                <v-text-field
                  label="発生場所"
                  variant="underlined"
                  v-model="filterCriteria.location"
                  prepend-icon="mdi-map-marker-radius-outline"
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
          color="primary"
          text="新規報告"
          prepend-icon="mdi-plus"
          @click="
            {
              (openReportDialog(), fetchEquipmentIdItems(['active']));
            }
          "
        >
        </v-btn>
        <v-dialog v-model="issuesReportDialog">
          <v-card title="新規トラブル対応報告" prepend-icon="mdi-plus">
            <v-divider></v-divider>
            <v-card-text>
              <v-form>
                <v-text-field
                  label="対応日時"
                  type="datetime-local"
                  v-model="newReport.respondedAt"
                  :rules="[rules.required]"
                  :error-messages="fieldErrors.respondedAt"
                  prepend-icon="mdi-calendar-clock"
                ></v-text-field>
                <v-text-field
                  label="報告者"
                  disabled
                  :model-value="userName"
                  prepend-icon="mdi-human-greeting-variant"
                ></v-text-field>
                <v-autocomplete
                  label="院内機器ID"
                  v-model="newReport.equipmentId"
                  hint="院内機器IDか製造番号のどちらかを入力してください。"
                  persistent-hint
                  clearable
                  prepend-icon="mdi-barcode-scan"
                  @click:prepend="dialog = true"
                  :error-messages="fieldErrors.equipmentId"
                  :items="equipmentIdItems"
                  :loading="loading"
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
                      {{ newReport.equipmentId }}
                      <QrcodeStream
                        @detect="onDetect"
                        :formats="['qr_code', 'linear_codes']"
                      />
                    </v-card-text>
                    <v-divider></v-divider>
                    <v-card-actions
                      ><v-btn
                        @click="dialog = false"
                        variant="plain"
                        color="grey-darken-4"
                        >戻る</v-btn
                      ><v-spacer></v-spacer
                      ><v-btn
                        @click="dialog = false"
                        variant="tonal"
                        color="info"
                        >決定</v-btn
                      ></v-card-actions
                    >
                  </v-card>
                </v-dialog>
                <v-text-field
                  label="製造番号"
                  v-model="newReport.equipmentSerialNumber"
                  hint="院内機器IDを選んだときは、空のままでも機器台帳の製造番号を記録します。"
                  persistent-hint
                  prepend-icon="mdi-numeric"
                  :error-messages="fieldErrors.equipmentSerialNumber"
                ></v-text-field>
                <v-text-field
                  label="発生場所"
                  v-model="newReport.location"
                  prepend-icon="mdi-map-marker-radius-outline"
                  :rules="[rules.required]"
                  :error-messages="fieldErrors.location"
                ></v-text-field>
                <v-textarea
                  label="不具合トラブル内容"
                  v-model="newReport.description"
                  prepend-icon="mdi-pencil-plus"
                  :rules="[rules.required]"
                  :error-messages="fieldErrors.description"
                ></v-textarea>
              </v-form>
            </v-card-text>
            <v-divider></v-divider>
            <v-card-actions>
              <v-btn
                text="閉じる"
                @click="issuesReportDialog = false"
                color="grey-darken-4"
                variant="plain"
              ></v-btn>
              <v-spacer></v-spacer>
              <v-btn
                text="保存する"
                append-icon="mdi-checkbox-marked-circle-plus-outline"
                variant="flat"
                @click="checkIssuesReportRules()"
                color="primary"
              ></v-btn
              ><v-dialog v-model="confirmationDialog">
                <v-card title="保存確認" prepend-icon="mdi-information-outline">
                  <v-divider></v-divider>
                  <v-card-text
                    ><p class="mb-2">
                      「保存する」を押すと直ちに保存処理が行われます。
                    </p>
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
                      @click="saveIssueReport()"
                    >
                      保存する
                    </v-btn></v-card-actions
                  >
                </v-card>
              </v-dialog></v-card-actions
            >
          </v-card>
        </v-dialog>
      </v-card-title>
      <v-divider></v-divider>
      <v-data-table-server
        :headers="headers"
        :items="issueItems"
        :items-length="totalItems"
        item-value="issueId"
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
            <template v-slot:activator="{ props: IssueEditActivaterProps }">
              <tr
                v-bind="IssueEditActivaterProps"
                class="clickable-table-row"
                @click="openIssueDetail(item)"
              >
                <td>{{ formatRespondedAt(item.respondedAt) }}</td>
                <td>{{ item.reporterName }}</td>
                <td>{{ item.equipmentId }}</td>
                <td>{{ item.equipmentSerialNumber }}</td>
                <td>{{ item.location }}</td>
                <td>{{ item.description }}</td>
              </tr></template
            >
            <template v-slot:default="{ isActive }">
              <v-card
                prepend-icon="mdi-clipboard-pulse-outline"
                title="トラブル報告詳細"
                :loading="loading"
              >
                <v-divider></v-divider>
                <v-card-text>
                  <div
                    class="inspection_detail_info"
                    style="min-width: 70vw"
                    v-if="issueDetail"
                  >
                    <h3>基本データ</h3>
                    <v-row>
                      <v-col cols="12" md="6">
                        <h4>対応日時</h4>
                        <p>{{ formatRespondedAt(issueDetail.respondedAt) }}</p>
                      </v-col>
                      <v-col cols="12" md="6">
                        <h4>発生場所</h4>
                        <p>{{ issueDetail.location }}</p>
                      </v-col>
                      <v-col cols="12" md="6">
                        <h4>報告者</h4>
                        <p>{{ issueDetail.reporterName }}</p>
                      </v-col>
                    </v-row>
                    <v-divider class="my-4"></v-divider>
                    <h3>機器情報</h3>
                    <v-row>
                      <v-col cols="12" md="6">
                        <h4>機器種別</h4>
                        <p>{{ equipmentDetail?.equipmentType }}</p>
                      </v-col>
                      <v-col cols="12" md="6">
                        <h4>機器名称</h4>
                        <p>{{ issueDetail.equipmentName }}</p>
                      </v-col>
                      <v-col cols="12" md="6">
                        <h4>型番</h4>
                        <p>{{ equipmentDetail?.equipmentModel }}</p>
                      </v-col>
                      <v-col cols="12" md="6">
                        <h4>院内機器ID</h4>
                        <p>{{ issueDetail.equipmentId }}</p>
                      </v-col>
                      <v-col cols="12" md="6">
                        <h4>シリアルナンバー</h4>
                        <!-- 製造番号を記録していない前の報告は、台帳の値を出す -->
                        <p>
                          {{
                            issueDetail.equipmentSerialNumber ??
                            equipmentDetail?.equipmentSerialNumber
                          }}
                        </p>
                      </v-col></v-row
                    >
                    <v-divider class="my-4"></v-divider>
                    <v-row>
                      <v-col cols="12" md="6">
                        <h4>不具合内容</h4>
                        <p>{{ issueDetail.description }}</p>
                      </v-col></v-row
                    >
                  </div>
                </v-card-text>
                <v-divider></v-divider>
                <v-card-actions>
                  <v-btn
                    v-if="issueDetail?.deletable"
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
                    variant="flat"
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
                            (historyDelete(item.issueId),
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
              </v-card>
            </template>
          </v-dialog>
        </template>
      </v-data-table-server>
      <v-divider></v-divider>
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
import type { FetchError } from 'ofetch';
import type { ApiError, FieldError, FieldErrorReason } from '~/types/api-error';

interface IssueItem {
  issueId: string;
  respondedAt: string;
  reporterName: string;
  equipmentId: string | null;
  equipmentSerialNumber: string | null;
  location: string | null;
  description: string;
}

interface IssueDetail extends IssueItem {
  equipmentName: string | null;
  createdAt: string | null;
  deletable: boolean;
}

interface IssuesFilterCriteria {
  equipmentId?: string;
  equipmentSerialNumber?: string;
  location?: string;
}

interface SortOption {
  key: string;
  order: 'asc' | 'desc';
}

interface EquipmentDetails {
  equipmentName: string;
  equipmentModel: string;
  equipmentSerialNumber: string;
  equipmentType: string;
}

interface NewIssueItem {
  /** 日本時間の日付と時刻（例：2026-10-16T14:30） */
  respondedAt: string;
  equipmentId: string | null;
  equipmentSerialNumber: string;
  location: string;
  description: string;
}

const loading = ref(true);
//ユーザーデータ
const { data } = useAuth();
const sessionData = computed(() => data.value as SessionData | null);
const userName = computed(() => sessionData.value?.name);

//Alert
const alertMessage = ref('');
const alertType = ref<'success' | 'info' | 'warning' | 'error'>('info');
const showAlert = ref(false);
const updateShowAlert = (value: boolean) => {
  showAlert.value = value;
};

//バリデーション
const rules = reactive({
  required: (value: string) => !!value || '入力必須項目です。',
  idreg: (value: string) =>
    (!!value && /^[a-zA-Z0-9-]+$/.test(value)) ||
    '半角英数字とハイフンのみ使用できます。',
});

const headers = [
  { title: '対応日時', sortable: true, key: 'respondedAt' },
  { title: '報告者', sortable: true, key: 'reporterName' },
  { title: '院内機器ID', sortable: true, key: 'equipmentId' },
  { title: '製造番号', sortable: true, key: 'equipmentSerialNumber' },
  { title: '発生場所', sortable: true, key: 'location' },
  { title: '不具合内容', sortable: false, key: 'description' },
];

// //フィルター機能
const filterCriteriaDialog = ref(false);
const respondedDate = shallowRef<Date | undefined>(undefined);
const filterCriteria = reactive<IssuesFilterCriteria>({
  equipmentId: '',
  equipmentSerialNumber: '',
  location: '',
});

//機器IDのオートコンプリート
const equipmentIdItems = ref<string[]>([]);
const fetchEquipmentIdItems = async (
  equipmentStatus: ('active' | 'inactive')[],
) => {
  loading.value = true;
  try {
    const response = await $fetch<{ items: string[] }>(
      '/api/v2/equipment/ids',
      { query: { equipmentStatus } },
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

//報告の詳細
const issueDetail = ref<IssueDetail | null>(null);
const equipmentDetail = ref<EquipmentDetails | null>(null);
let openedIssueId = '';
const openIssueDetail = async ({ issueId, equipmentId }: IssueItem) => {
  openedIssueId = issueId;
  issueDetail.value = null;
  equipmentDetail.value = null;
  loading.value = true;
  await Promise.all([
    fetchIssueDetail(issueId),
    equipmentId ? fetchEquipmentDetail(issueId, equipmentId) : undefined,
  ]);
  if (openedIssueId === issueId) loading.value = false;
};

const fetchIssueDetail = async (issueId: string) => {
  try {
    const response = await $fetch<IssueDetail>(
      `/api/v2/issues/${encodeURIComponent(issueId)}`,
    );
    // 待つ間に別の報告が開かれていたら捨てる
    if (openedIssueId === issueId) issueDetail.value = response;
  } catch (error) {
    if (openedIssueId !== issueId) return;
    alertMessage.value = getApiErrorMessage(
      error,
      'トラブル報告の詳細の取得中にエラーが発生しました。',
    );
    alertType.value = 'error';
    showAlert.value = true;
    console.error('[issue-details]Load error:', error);
  }
};

//機器の詳細データの取得
const fetchEquipmentDetail = async (issueId: string, equipmentId: string) => {
  try {
    const response = await $fetch<EquipmentDetails>(
      `/api/v2/equipment/id/${encodeURIComponent(equipmentId)}`,
    );
    if (openedIssueId === issueId) equipmentDetail.value = response;
  } catch (error) {
    if (openedIssueId !== issueId) return;
    alertMessage.value = getApiErrorMessage(
      error,
      '機器の詳細データの取得中にエラーが発生しました。',
    );
    alertType.value = 'error';
    showAlert.value = true;
    console.error('[equipment-details]Load error:', error);
  }
};

import { format } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
//バーコードリーダー機能
//今後機能変更予定
import { QrcodeStream } from 'vue-qrcode-reader';

const dialog = ref(false);
const onDetect = (detectedCodes: any) => {
  newReport.value.equipmentId = detectedCodes[0].rawValue;
  dialog.value = false;
};

const scanEquipmentDialog = ref(false);
const onDetectFilterEquipmentId = (detectedCodes: any) => {
  filterCriteria.equipmentId = detectedCodes[0].rawValue;
  scanEquipmentDialog.value = false;
};

//フィルター実行
const applyFilter = () => {
  filterCriteriaDialog.value = false;
  loadItems(1, 10, sortBy.value, filterCriteria);
};
const clearFilter = () => {
  for (let key in filterCriteria) {
    if (Object.hasOwn(filterCriteria, key)) {
      filterCriteria[key as keyof IssuesFilterCriteria] = undefined;
    }
  }
  respondedDate.value = undefined;
};

const issueItems = ref<IssueItem[]>([]);
const totalItems = ref(0);
const sortBy = ref<SortOption[]>([{ key: 'respondedAt', order: 'desc' }]);
const loadItems = async (
  page: number = 1,
  itemsPerPage: number = 10,
  sortBy: SortOption[] = [],
  filterCriteria: IssuesFilterCriteria = {},
) => {
  loading.value = true;
  const { sortKey, sortOrder } = getSortOptions(sortBy);
  try {
    const response = await $fetch<{ items: IssueItem[]; total: number }>(
      '/api/v2/issues',
      {
        query: {
          page,
          itemsPerPage,
          sortBy: sortKey,
          sortOrder,
          respondedDate:
            respondedDate.value && format(respondedDate.value, 'yyyy-MM-dd'),
          equipmentId: filterCriteria.equipmentId || undefined,
          equipmentSerialNumber:
            filterCriteria.equipmentSerialNumber || undefined,
          location: filterCriteria.location || undefined,
        },
      },
    );
    issueItems.value = response.items;
    totalItems.value = response.total;
  } catch (error) {
    alertMessage.value = getApiErrorMessage(
      error,
      'データ取得中にエラーが発生しました。',
    );
    alertType.value = 'error';
    showAlert.value = true;
    console.error('[issues-list]Load error:', error);
  } finally {
    loading.value = false;
  }
};

const getSortOptions = (sortBy: SortOption[]) => {
  const sortKey = sortBy.length ? sortBy[0].key : 'respondedAt';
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
  loadItems(page, itemsPerPage, sortBy, filterCriteria);
};

const formatRespondedAt = (respondedAt: string) =>
  formatInTimeZone(respondedAt, 'Asia/Tokyo', 'yyyy-MM-dd HH:mm');

//新規報告ダイアログ
const issuesReportDialog = ref(false);
const getCurrentDateTime = () =>
  formatInTimeZone(new Date(), 'Asia/Tokyo', "yyyy-MM-dd'T'HH:mm");

let initialRespondedAt = '';
const createNewReport = (): NewIssueItem => {
  initialRespondedAt = getCurrentDateTime();
  return {
    respondedAt: initialRespondedAt,
    equipmentId: null,
    equipmentSerialNumber: '',
    location: '',
    description: '',
  };
};
const newReport = ref(createNewReport());

const openReportDialog = () => {
  // 利用者が変えていなければ、開いた時点の日時に進める
  if (newReport.value.respondedAt === initialRespondedAt) {
    initialRespondedAt = getCurrentDateTime();
    newReport.value.respondedAt = initialRespondedAt;
  }
  issuesReportDialog.value = true;
};

//入力欄ごとの誤り
const FIELD_ERROR_MESSAGES: Partial<Record<FieldErrorReason, string>> = {
  required: '入力必須項目です。',
  too_big: '文字数が多すぎます。',
  in_future: '未来の日時は入力できません。',
  not_found: '機器台帳に登録されていません。',
  equipment_inactive: '使用を終了した機器です。',
  serial_number_mismatch: '機器台帳の製造番号と違います。',
  multiple_matches:
    '同じ製造番号の機器が複数あります。院内機器IDを入力してください。',
};
const fieldErrors = ref<Partial<Record<string, string>>>({});
const showFieldErrors = (fields: FieldError[]) => {
  fieldErrors.value = Object.fromEntries(
    fields.map(({ field, reason }) => [
      field,
      FIELD_ERROR_MESSAGES[reason] ?? '入力内容に誤りがあります。',
    ]),
  );
};

//未入力バリデーション
const confirmationDialog = ref(false);
const checkIssuesReportRules = () => {
  const report = newReport.value;
  const hasEquipment =
    report.equipmentId || report.equipmentSerialNumber.trim();
  const emptyFields = [
    ...(report.respondedAt ? [] : ['respondedAt']),
    ...(hasEquipment ? [] : ['equipmentId', 'equipmentSerialNumber']),
    ...(report.location ? [] : ['location']),
    ...(report.description ? [] : ['description']),
  ];
  showFieldErrors(emptyFields.map((field) => ({ field, reason: 'required' })));

  if (emptyFields.length > 0) {
    alertMessage.value = '空の入力必須項目があります。';
    alertType.value = 'error';
    showAlert.value = true;
    return;
  }
  confirmationDialog.value = true;
};

//新規報告
const saveIssueReport = async () => {
  try {
    await $fetch('/api/v2/issues', {
      method: 'POST',
      body: {
        ...newReport.value,
        // 端末の地域の設定に関わらず、入力を日本時間として送る
        respondedAt: `${newReport.value.respondedAt}:00+09:00`,
      },
    });
    loadItems();
    issuesReportDialog.value = false;
    confirmationDialog.value = false;
    newReport.value = createNewReport();
    alertMessage.value = 'トラブル対応報告を保存しました。';
    alertType.value = 'success';
    showAlert.value = true;
  } catch (error) {
    confirmationDialog.value = false;
    const apiError = (error as FetchError<Partial<ApiError>>).data;
    if (apiError?.code === 'INVALID_INPUT') {
      showFieldErrors(apiError.details?.fields ?? []);
    }
    alertMessage.value = getApiErrorMessage(
      error,
      'トラブル対応報告の保存中に問題が発生しました。内容を確認の上、再度確保存してください。',
    );
    alertType.value = 'error';
    showAlert.value = true;
    console.error('[issue-add]New add error:', error);
  }
};

//報告削除
const historyDeleteDialog = ref(false);
const disabled = ref(false);
const historyDelete = async (issueId: string) => {
  loading.value = true;
  disabled.value = true;
  try {
    await $fetch(`/api/v2/issues/${encodeURIComponent(issueId)}`, {
      method: 'DELETE',
    });
    alertMessage.value = 'トラブル対応履歴の削除が成功しました。';
    alertType.value = 'success';
    showAlert.value = true;
  } catch (error) {
    alertMessage.value = getApiErrorMessage(
      error,
      'トラブル対応履歴の削除中に問題が発生しました。一覧を読み込み直して確かめてください。',
    );
    alertType.value = 'error';
    showAlert.value = true;
    console.error('[issue-delete]Delete error:', error);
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
</style>
