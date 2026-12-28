<template>
  <div>
    <h2><v-icon>mdi-account</v-icon> マイアカウント設定</h2>
    <v-card class="my-5">
      <v-card-text>
        <v-row
          ><v-col
            cols="12"
            sm="4"
            class="d-flex flex-column align-center justify-center"
          >
            <v-avatar size="80" variant="elevated" color="primary" class="mb-4"
              >ME</v-avatar
            >
            <p class="text-caption">{{ facilityName }}</p>
            <p class="text-h5">{{ inputUserName }}</p>
          </v-col>
          <v-divider vertical class="d-none d-sm-flex my-3"></v-divider>
          <v-divider class="d-sm-none d-flex mx-3"></v-divider>
          <v-col cols="12" sm="8">
            <v-form ref="form" @submit.prevent="updateUserInfo">
            <v-row class="mt-3">
              <v-col sm="6" cols="12">
                <v-text-field
                  label="ユーザー名"
                  v-model="inputUserName"
                  variant="underlined"
                  density="compact"
                  :rules="[rules.required]"
                ></v-text-field>
                <v-text-field
                  label="メールアドレス"
                  v-model="inputUserEmail"
                  variant="underlined"
                  density="compact"
                  :rules="[rules.required, rules.email]"
                  required
                ></v-text-field>
              </v-col>
              <v-col sm="6" cols="12">
                <v-text-field
                  v-model="password"
                  label="新しいパスワード"
                  type="password"
                  autocomplete="new-password"
                  variant="underlined"
                  density="compact"
                  :rules="[rules.password]"
                  hint="変更するときだけ、半角の英字・数字・記号8〜72文字で入力してください。"
                  persistent-hint
                />
                <v-text-field
                  v-model="confirmPassword"
                  label="新しいパスワード確認"
                  type="password"
                  autocomplete="new-password"
                  variant="underlined"
                  density="compact"
                  :rules="[rules.matchPassword]"
                />
              </v-col>
              <v-col cols="12">
                <v-text-field
                  v-model="currentPassword"
                  label="今のパスワード"
                  type="password"
                  autocomplete="current-password"
                  variant="underlined"
                  density="compact"
                  :rules="[rules.required]"
                  hint="変更を保存するには、今のパスワードの入力が必要です。"
                  persistent-hint
                />
              </v-col>
            </v-row>
            <v-card-actions>
              <v-spacer></v-spacer>
              <v-btn
                color="primary"
                text="保存する"
                variant="flat"
                type="submit"
                :loading="loading"
              ></v-btn> </v-card-actions></v-form></v-col></v-row
      ></v-card-text>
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
const loading = ref(false);

//ユーザーデータ
const { data, refresh } = useAuth();
const sessionData = computed(() => data.value as SessionData | null);
const userName = computed(() => sessionData.value?.name);
const userEmail = computed(() => sessionData.value?.email);
const facilityName = computed(() => sessionData.value?.facilityName);

//アラート
const alertMessage = ref('');
const alertType = ref<'success' | 'info' | 'warning' | 'error'>('info');
const showAlert = ref(false);
const updateShowAlert = (value: boolean) => {
  showAlert.value = value;
};

//バリデーション
const rules = {
  required: (value: string) => !!value || '必須項目です',
  email: (value: string) =>
    /.+@.+\..+/.test(value) || '有効なメールアドレスを入力してください',
  password: (value: string) =>
    !value ||
    /^[!-~]{8,72}$/.test(value) ||
    'パスワードは半角の英字・数字・記号で8〜72文字にしてください',
  matchPassword: (value: string) =>
    value === password.value || 'パスワードが一致しません',
};

const inputUserName = ref<string>(userName.value ?? '');
const inputUserEmail = ref<string>(userEmail.value ?? '');
const password = ref('');
const confirmPassword = ref('');
const currentPassword = ref('');
const form = ref<{
  validate: () => Promise<{ valid: boolean }>;
  resetValidation: () => void;
}>();

const showResult = (type: 'success' | 'info' | 'error', message: string) => {
  alertType.value = type;
  alertMessage.value = message;
  showAlert.value = true;
};

// 変えた項目だけを送る
const getChanges = () => ({
  ...(inputUserName.value !== userName.value && {
    userName: inputUserName.value,
  }),
  ...(inputUserEmail.value !== userEmail.value && {
    userEmail: inputUserEmail.value,
  }),
  ...(password.value && { password: password.value }),
});

const updateUserInfo = async () => {
  const changes = getChanges();
  if (Object.keys(changes).length === 0) {
    showResult('info', '変更された項目がありません。');
    return;
  }
  if (!(await form.value?.validate())?.valid) return;

  loading.value = true;
  try {
    await $fetch('/api/v2/settings/profile', {
      method: 'PATCH',
      body: { ...changes, currentPassword: currentPassword.value },
    });
    // 画面の名前とメールアドレスは、ログイン情報から出している
    await refresh();
    password.value = '';
    confirmPassword.value = '';
    currentPassword.value = '';
    await nextTick();
    form.value?.resetValidation();
    showResult('success', 'アカウント情報を更新しました。');
  } catch (error) {
    console.error('[edit-userdata]Load error:', error);
    showResult(
      'error',
      getApiErrorMessage(
        error,
        'ユーザーデータを登録中にエラーが発生しました。',
      ),
    );
  } finally {
    loading.value = false;
  }
};
</script>
