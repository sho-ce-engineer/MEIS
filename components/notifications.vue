<template>
  <v-data-table-server
    :headers="headers"
    :items="notificationsItems"
    :items-length="totalItems"
    item-value="announcementId"
    class="elevation-1"
    :loading="loading"
    :items-per-page="10"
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
      <tr
        :class="['clickable-table-row', { 'viewed-item': item.isViewed }]"
        @click="openAnnouncement(item.announcementId)"
      >
        <td width="10%">{{ item.createdAt }}</td>
        <td
          width="10%"
          :class="[
            getImportanceClass(item.importanceLevel),
            { 'viewed-item': item.isViewed },
          ]"
        >
          {{ item.importanceLevel }}
        </td>
        <td>{{ item.title }}</td>
      </tr>
    </template>
  </v-data-table-server>
  <v-dialog v-model="announcementDialog" width="auto" scrollable>
    <v-card
      v-if="openedAnnouncement"
      prepend-icon="mdi-bell"
      :title="openedAnnouncement.title"
      width="65vw"
    >
      <v-divider></v-divider>
      <v-card-text>
        <div class="text-medium-emphasis text-right">
          公開日：{{ openedAnnouncement.createdAt }}
        </div>
        <div class="text-medium-emphasis text-right">
          重要度：<span
            :class="getImportanceClass(openedAnnouncement.importanceLevel)"
            >{{ openedAnnouncement.importanceLevel }}</span
          >
        </div>
        <div class="text-h5 text-center mb-5">
          {{ openedAnnouncement.title }}
        </div>
        <p v-html="openedAnnouncement.message"></p>
      </v-card-text>
      <v-divider></v-divider>
      <v-card-actions>
        <v-btn text="閉じる" @click="announcementDialog = false"></v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <UiAlert
    :showAlert="showAlert"
    :alertMessage="alertMessage"
    :alertType="alertType"
    @update:showAlert="updateShowAlert"
  />
</template>
<script setup lang="ts">
interface AnnouncementSummary {
  announcementId: number;
  title: string;
  importanceLevel: string;
  createdAt: string | null;
  isViewed: boolean;
}

interface Announcement extends AnnouncementSummary {
  message: string;
  viewedAt: string | null;
}

interface AnnouncementsResponse {
  items: AnnouncementSummary[];
  total: number;
}

interface SortOption {
  key: string;
  order: 'asc' | 'desc';
}
const emit = defineEmits<{
  read: [];
}>();
const loading = ref(false);

const notificationsItems = ref<AnnouncementSummary[]>([]);
const totalItems = ref(0);
const announcementDialog = ref(false);
const openedAnnouncement = ref<Announcement | null>(null);
const sortBy = ref<SortOption[]>([{ key: 'createdAt', order: 'desc' }]);

//Alert
const alertMessage = ref('');
const alertType = ref<'success' | 'info' | 'warning' | 'error'>('info');
const showAlert = ref(false);
const updateShowAlert = (value: boolean) => {
  showAlert.value = value;
};

// ヘッダー情報
const headers = [
  { title: '通知日', sortable: true, key: 'createdAt' },
  { title: '重要度', sortable: true, key: 'importanceLevel' },
  { title: 'タイトル', sortable: false, key: 'title' },
];

// データの取得
const loadItems = async (
  page: number = 1,
  itemsPerPage: number = 10,
  sortBy: SortOption[] = [],
) => {
  loading.value = true;
  try {
    const { sortKey, sortOrder } = getSortOptions(sortBy);
    const response = await $fetch<AnnouncementsResponse>(
      '/api/v2/notifications/announcements',
      {
        query: { page, itemsPerPage, sortBy: sortKey, sortOrder },
      },
    );
    notificationsItems.value = response.items;
    totalItems.value = response.total;
  } catch (error) {
    alertMessage.value = getApiErrorMessage(
      error,
      '通知の取得に失敗しました。',
    );
    alertType.value = 'error';
    showAlert.value = true;
    console.error('[notifications]Error loading notifications:', error);
  } finally {
    loading.value = false;
  }
};

// ソートオプションの取得
const getSortOptions = (sortBy: SortOption[]) => {
  const sortKey = sortBy.length ? sortBy[0].key : 'createdAt';
  const sortOrder = sortBy.length ? sortBy[0].order : 'desc';
  return { sortKey, sortOrder };
};

// オプション変更時のハンドリング
const handleUpdateOptions = (options: {
  page: number;
  itemsPerPage: number;
  sortBy: SortOption[];
}) => {
  const { page, itemsPerPage, sortBy } = options;
  loadItems(page, itemsPerPage, sortBy);
};

//重要度に合わせたカラー変更
const getImportanceClass = (importanceLevel: string) => {
  switch (importanceLevel) {
    case 'low':
      return 'low-importance';
    case 'normal':
      return 'medium-importance';
    case 'high':
      return 'high-importance';
    default:
      return '';
  }
};

// 本文を取得して開き、未読なら既読にする
const openAnnouncement = async (announcementId: number) => {
  if (loading.value) return;
  loading.value = true;
  try {
    openedAnnouncement.value = await $fetch<Announcement>(
      `/api/v2/notifications/announcements/${announcementId}`,
    );
    announcementDialog.value = true;
  } catch (error) {
    alertMessage.value = getApiErrorMessage(
      error,
      'お知らせを開けませんでした。公開が終わっている可能性があります。',
    );
    alertType.value = 'error';
    showAlert.value = true;
    console.error('[notifications]Error loading announcement:', error);
    return;
  } finally {
    loading.value = false;
  }

  if (!openedAnnouncement.value.isViewed) await markAsViewed(announcementId);
};

//既読処理
const markAsViewed = async (announcementId: number) => {
  try {
    await $fetch(
      `/api/v2/notifications/announcements/${announcementId}/read-status`,
      { method: 'PUT' },
    );
    const notification = notificationsItems.value.find(
      (item) => item.announcementId === announcementId,
    );
    if (notification) notification.isViewed = true;
    emit('read');
  } catch (error) {
    alertMessage.value = getApiErrorMessage(
      error,
      '通知の既読処理に失敗しました。',
    );
    alertType.value = 'error';
    showAlert.value = true;
    console.error('[notifications]Error updating notification:', error);
  }
};
</script>

<style scoped>
.clickable-table-row {
  cursor: pointer;
}
/* Notificatiols重要度 */
.low-importance {
  color: #039be5;
}
.medium-importance {
  color: #039be5;
}
.high-importance {
  color: #e53935;
}
.viewed-item {
  color: gray !important;
}
</style>
