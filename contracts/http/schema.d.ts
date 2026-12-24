export interface paths {
    "/api/account/login/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description 400: invalid fields (`errors.<field>`) or an unparseable body (`errors.detail`). 401: wrong email or password (`errors.non_field_errors[0]`), or a rejected Authorization header (`errors.detail`). 403: the email is not verified yet (production only). */
        post: operations["account_login_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/account/profile/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["account_profile_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["account_profile_partial_update"];
        trace?: never;
    };
    "/api/plans/me/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description The caller's effective plan plus live usage counters. */
        get: operations["plans_me_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/videos/summary/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["videos_summary_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/videos/chat/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["videos_chat_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/plans/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Public plan catalogue: powers the pricing page and guest limit values. */
        get: operations["plans_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/billing/catalog/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * @description Purchase metadata for the pricing page: which plans are buyable, their
         *     annual price, and the Paddle price ids. Plan limits come from /api/plans/.
         */
        get: operations["billing_catalog_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/billing/subscription/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description The signed-in user's Paddle subscription state (plan/usage: /api/plans/me/). */
        get: operations["billing_subscription_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/billing/checkout/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * @description Everything Paddle.js needs to open the overlay checkout for a plan.
         *
         *     No server-side transaction is created: the browser opens the checkout with
         *     a price id, and the webhook brings the resulting subscription back to us
         *     (with our user id in custom_data).
         */
        post: operations["billing_checkout_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/billing/checkout/release/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["billing_checkout_release_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/billing/cancel/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Schedule cancellation at period end (the webhook records the change). */
        post: operations["billing_cancel_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/billing/webhook/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Receives Paddle notifications. Signature-verified, so AllowAny is safe. */
        post: operations["billing_webhook_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/account/signup/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description 201 also when the verification email could not be sent; `msg` says so. 401: a rejected Authorization header. */
        post: operations["account_signup_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/account/change-password/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["account_change_password_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/account/reset-password/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description 400 also when the email could not be sent (`errors.non_field_errors[0]`). 401: a rejected Authorization header. */
        post: operations["account_reset_password_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/account/reset-password/{uid}/{token}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description `uid` and `token` come from the emailed link. 401: a rejected Authorization header. */
        post: operations["account_reset_password_create_2"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/account/obtain-token/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * @description Takes a set of user credentials and returns an access and refresh JSON web
         *     token pair to prove the authentication of those credentials.
         */
        post: operations["account_obtain_token_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/account/refresh-token/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * @description Takes a refresh type JSON web token and returns an access type JSON web
         *     token if the refresh token is valid.
         */
        post: operations["account_refresh_token_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/account/logout/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["account_logout_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/account/google-login/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description 400: a missing or rejected Google token (`error`). 503: Google could not be reached. 401: a rejected Authorization header, or the account was deleted during the sign-in. */
        post: operations["account_google_login_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/account/verify-email/{uid}/{token}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description `uid` and `token` come from the emailed link. 401: a rejected Authorization header. */
        get: operations["account_verify_email_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/account/resend-verification/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description 200 has the same body whether or not an unverified account exists. 400: an unparseable body. 401: a rejected Authorization header. */
        post: operations["account_resend_verification_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/account/delete/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * @description Permanently delete the caller's account after re-authentication.
         *
         *     POST (not DELETE) because the request carries credentials in its body.
         *     Uses the default renderer so errors keep the structured
         *     `{code, reason, message}` shape. See account/deletion.py.
         */
        post: operations["account_delete_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/files/folder-files/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["files_folder_files_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/files/move-file/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["files_move_file_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/files/search-files/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["files_search_files_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/files/storage-info/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["files_storage_info_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/sync/status/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Sync mode (enabled / read_only / unavailable), quota and per-video caps. */
        get: operations["sync_status_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/sync/changes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Incremental pull: every change (including tombstones) after `since`. */
        get: operations["sync_changes_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/sync/content/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description All live items for one piece of content, for re-hydrating an evicted cache. */
        get: operations["sync_content_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/sync/push/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Batch upsert/delete. Each item succeeds or fails on its own. */
        post: operations["sync_push_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/sync/screenshots/upload-url/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Step 1 of an upload: reserve quota and get a presigned PUT URL. */
        post: operations["sync_screenshots_upload_url_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/sync/screenshots/commit/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Step 3 of an upload: verify the object in the bucket and publish the row. */
        post: operations["sync_screenshots_commit_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/sync/screenshots/{client_id}/image-url/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Fresh presigned GET for a screenshot whose earlier URL expired. */
        get: operations["sync_screenshots_image_url_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/files/files/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["files_files_retrieve"];
        put?: never;
        post: operations["files_files_create"];
        delete: operations["files_files_destroy"];
        options?: never;
        head?: never;
        patch: operations["files_files_partial_update"];
        trace?: never;
    };
    "/api/files/folders/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["files_folders_list"];
        put?: never;
        post: operations["files_folders_create"];
        delete: operations["files_folders_destroy"];
        options?: never;
        head?: never;
        patch: operations["files_folders_partial_update"];
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        UserLoginRequest: {
            /** Format: email */
            email: string;
            password: string;
        };
        LoginResponse: {
            msg: string;
            token: components["schemas"]["TokenPair"];
        };
        TokenPair: {
            access: string;
            refresh: string;
        };
        LoginBadRequest: components["schemas"]["FieldErrors"] | components["schemas"]["WrappedDetailError"];
        /**
         * @description Validation and login errors on account routes.
         *
         *     {"errors": {"<field>" | "non_field_errors": ["message", ...]}}. Clients show
         *     `errors.non_field_errors[0]` when present, else the first field message.
         */
        FieldErrors: {
            errors: {
                [key: string]: string[];
            };
        };
        /** @description A DRF error re-wrapped by account.renderers.UserRenderer: {"errors": {"detail": "..."}}. */
        WrappedDetailError: {
            errors: components["schemas"]["WrappedDetail"];
        };
        WrappedDetail: {
            detail: string;
        };
        LoginUnauthorized: components["schemas"]["NonFieldErrors"] | components["schemas"]["WrappedDetailError"];
        /** @description A request-level refusal on account routes: {"errors": {"non_field_errors": ["message", ...]}}. */
        NonFieldErrors: {
            errors: components["schemas"]["NonFieldErrorList"];
        };
        NonFieldErrorList: {
            non_field_errors: string[];
        };
        UserProfile: {
            /** Format: email */
            email: string;
            /** Format: uuid */
            readonly id: string;
            name: string;
        };
        MyPlanResponse: {
            plan: components["schemas"]["Plan"];
            usage: components["schemas"]["Usage"];
        };
        /**
         * @description Output only. Every field is always emitted, so mark each one required: the OpenAPI
         *     document would otherwise inherit the model defaults as optional fields.
         */
        Plan: {
            /** @description Sync extension notes, screenshots, summaries and key points to the server */
            cloud_sync: boolean;
            /** Format: int64 */
            daily_chat_messages: number;
            /** Format: int64 */
            daily_summaries: number;
            description: string;
            /** Format: int64 */
            max_chat_query_chars: number;
            /** Format: int64 */
            max_file_size_mb: number;
            /** Format: int64 */
            max_note_chars: number;
            /** Format: int64 */
            max_notes_per_video: number;
            /** Format: int64 */
            max_screenshots_per_video: number;
            /** Format: double */
            monthly_price_usd: number;
            name: string;
            slug: string;
            /** Format: int64 */
            storage_limit_mb: number;
            /**
             * Format: int64
             * @description Max transcript tokens sent per AI request (video token limit)
             */
            transcript_token_budget: number;
        };
        Usage: {
            chat: components["schemas"]["UsageCounter"];
            summary: components["schemas"]["UsageCounter"];
        };
        UsageCounter: {
            limit: number;
            /** @description max(0, limit - used) */
            remaining: number;
            /**
             * Format: date-time
             * @description UTC ISO-8601 (`+00:00`) moment the oldest counted use leaves the rolling 24-hour window; null when nothing is counted.
             */
            resets_at: string | null;
            used: number;
        };
        /** @description DRF's default error body, e.g. a 401 on a route without UserRenderer. */
        DetailError: {
            detail: string;
        };
        SummaryResponse: {
            keypoints: string[];
            message: string;
            slice_time: number;
            success: boolean;
            summary: string;
            youtube_url: string;
        };
        PlainFieldErrors: {
            [key: string]: string[];
        };
        /**
         * @description Structured 429 body from plans.services.LimitExceeded and plans.throttling.RateLimited.
         *
         *     `resets_at` is omitted (never null) when waiting does not help (zero plan limit,
         *     storage full, max file size, or cloud sync unavailable).
         */
        LimitExceeded: {
            code: components["schemas"]["LimitExceededCodeEnum"];
            cta: components["schemas"]["CtaEnum"];
            message: string;
            reason: string;
            /**
             * Format: date-time
             * @description UTC ISO-8601 (`+00:00`) moment the next allowance returns or the throttle expires; omitted when waiting does not help.
             */
            resets_at?: string;
        };
        /**
         * @description * `limit_exceeded` - limit_exceeded
         * @enum {string}
         */
        LimitExceededCodeEnum: "limit_exceeded";
        /**
         * @description * `upgrade` - upgrade
         *     * `wait` - wait
         * @enum {string}
         */
        CtaEnum: "upgrade" | "wait";
        /**
         * @description 500 response from SummaryView: `generate_summary` errors include `success` and
         *     `message`, while uncaught view exceptions return only `error`.
         */
        SummaryInternalError: {
            error: string;
            message?: string;
            success?: boolean;
        };
        PlanListResponse: {
            plans: components["schemas"]["Plan"][];
        };
        BillingCatalogResponse: {
            catalog: components["schemas"]["CatalogEntry"][];
        };
        CatalogEntry: {
            /** Format: double */
            annual_price_usd: number;
            /** Format: double */
            monthly_price_usd: number;
            /** @description Empty until the plan is synced to Paddle; checkout is then unavailable. */
            paddle_price_id_annual: string;
            /** @description Empty until the plan is synced to Paddle; checkout is then unavailable. */
            paddle_price_id_monthly: string;
            plan_slug: string;
        };
        SubscriptionResponse: {
            /** @description A checkout was started and has not finished or expired. */
            checkout_pending: boolean;
            subscription: components["schemas"]["SubscriptionState"] | null;
        };
        SubscriptionState: {
            billing_cycle: components["schemas"]["BillingCycleEnum"];
            cancel_at_period_end: boolean;
            /** Format: date-time */
            current_period_end: string | null;
            plan_slug: string;
            status: components["schemas"]["SubscriptionStateStatusEnum"];
        } | null;
        /**
         * @description * `monthly` - monthly
         *     * `annual` - annual
         * @enum {string}
         */
        BillingCycleEnum: "monthly" | "annual";
        /**
         * @description * `active` - active
         *     * `trialing` - trialing
         *     * `past_due` - past_due
         *     * `paused` - paused
         *     * `canceled` - canceled
         * @enum {string}
         */
        SubscriptionStateStatusEnum: "active" | "trialing" | "past_due" | "paused" | "canceled";
        CheckoutInputRequest: {
            /** @default monthly */
            billing_cycle: components["schemas"]["BillingCycleEnum"];
            plan_code: string;
        };
        CheckoutConfigResponse: {
            /** Format: uuid */
            checkout_id: string;
            client_token: string;
            /** Format: email */
            email: string;
            environment: string;
            price_id: string;
            /** Format: uuid */
            user_id: string;
        };
        PlainBadRequest: components["schemas"]["PlainFieldErrors"] | components["schemas"]["DetailError"];
        CheckoutConflict: {
            code: components["schemas"]["CheckoutConflictCodeEnum"];
            error: string;
        };
        /**
         * @description * `subscription_active` - subscription_active
         *     * `checkout_pending` - checkout_pending
         * @enum {string}
         */
        CheckoutConflictCodeEnum: "subscription_active" | "checkout_pending";
        /** @description Plain error envelope used by hand-built views: {"error": "..."}. */
        ErrorMessage: {
            error: string;
        };
        ReleaseCheckoutInputRequest: {
            /** Format: uuid */
            checkout_id: string;
        };
        /** @description Plain confirmation used by account and billing views: {"msg": "..."}. */
        Msg: {
            msg: string;
        };
        WebhookAccepted: {
            ok: boolean;
        };
        UserRegistrationRequest: {
            /** Format: email */
            email: string;
            name?: string;
            password: string;
        };
        SignupResponse: {
            msg: string;
            /** @description Only outside production, where accounts are verified automatically. */
            token?: components["schemas"]["TokenPair"];
        };
        AccountBadRequest: components["schemas"]["FieldErrors"] | components["schemas"]["WrappedDetailError"];
        /** @description Only the display name can be changed here; the email is the sign-in identity. */
        PatchedUserProfileUpdateRequest: {
            name?: string;
        };
        UserChangePasswordRequest: {
            /** @description Current password, required for accounts that have a password. */
            current_password?: string;
            /** @description Recent Google ID token, required for Google-only accounts without a password. */
            google_id_token?: string;
            password: string;
        };
        SendPasswordResetEmailRequest: {
            /** Format: email */
            email: string;
        };
        UserPasswordResetRequest: {
            password: string;
        };
        TokenObtainPairRequest: {
            email: string;
            password: string;
        };
        TokenRefreshRequest: {
            refresh: string;
        };
        RefreshedToken: {
            access: string;
            /** @description Present when JWT_ROTATE_REFRESH_TOKENS is enabled. */
            refresh?: string;
        };
        /** @description simplejwt's body for a token it rejects. */
        TokenRefused: {
            code: string;
            detail: string;
        };
        LogoutInputRequest: {
            refresh: string;
        };
        ErrorOrDetail: components["schemas"]["ErrorMessage"] | components["schemas"]["DetailError"];
        GoogleLoginInputRequest: {
            /** @description Google ID token */
            token: string;
        };
        ErrorOrWrappedDetail: components["schemas"]["ErrorMessage"] | components["schemas"]["WrappedDetailError"];
        EmailVerificationResponse: {
            msg: string;
            /** @description Omitted when the email was already verified; the user signs in as usual. */
            token?: components["schemas"]["TokenPair"];
        };
        ResendVerificationInputRequest: {
            email: string;
        };
        DeleteAccountInputRequest: {
            /** @description For Google-only accounts: a token from a new Google sign-in. */
            google_id_token?: string;
            /** @description For accounts that have a password. */
            password?: string;
        };
        AccountDeleted: {
            msg: string;
            status: components["schemas"]["AccountDeletedStatusEnum"];
        };
        /**
         * @description * `deleted` - deleted
         * @enum {string}
         */
        AccountDeletedStatusEnum: "deleted";
        AccountDeletionBadRequest: components["schemas"]["AccountDeletionRefused"] | components["schemas"]["DetailError"];
        /** @description Body of account.deletion.AccountDeletionRefused. */
        AccountDeletionRefused: {
            code: components["schemas"]["AccountDeletionRefusedCodeEnum"];
            message: string;
            reason: string;
        };
        /**
         * @description * `account_deletion_refused` - account_deletion_refused
         * @enum {string}
         */
        AccountDeletionRefusedCodeEnum: "account_deletion_refused";
        FolderFilesResponse: {
            files: components["schemas"]["FolderFile"][];
            folder_name: string;
        };
        FolderFile: {
            /** Format: date-time */
            created_date: string;
            /** Format: uuid */
            folder_id: string;
            /** Format: uuid */
            id: string;
            name: string;
            path: string;
        };
        MoveFileInputRequest: {
            /** Format: uuid */
            file_id: string;
            /** Format: uuid */
            new_folder_id: string;
        };
        MoveFileResponse: {
            message: string;
            success: boolean;
        };
        FileSearchResponse: {
            files: components["schemas"]["FoundFile"][];
        };
        FoundFile: {
            /** Format: date-time */
            created_date: string;
            /** Format: uuid */
            id: string;
            name: string;
            path: string;
        };
        /** @description Plain confirmation used by file views: {"message": "..."}. */
        Message: {
            message: string;
        };
        /** @description Sizes in bytes. */
        StorageInfoResponse: {
            /** Format: double */
            allowed_space: number;
            message: string;
            /** Format: double */
            remaining_space: number;
            /** Format: double */
            used_space: number;
        };
        SyncStatusResponse: {
            /** Format: date-time */
            delete_after: string | null;
            limits: components["schemas"]["SyncLimits"];
            mode: components["schemas"]["ModeEnum"];
            plan: string;
            /** Format: date-time */
            read_only_since: string | null;
            storage: components["schemas"]["SyncStorage"];
        };
        SyncLimits: {
            max_note_chars: number;
            max_notes_per_video: number;
            max_screenshot_bytes: number;
            max_screenshots_per_video: number;
        };
        /**
         * @description * `enabled` - enabled
         *     * `read_only` - read_only
         *     * `unavailable` - unavailable
         * @enum {string}
         */
        ModeEnum: "enabled" | "read_only" | "unavailable";
        SyncStorage: {
            allowed_space: number;
            /** Format: double */
            remaining_space: number;
            screenshot_space: number;
            /** Format: double */
            used_space: number;
        };
        SyncChangesResponse: {
            has_more: boolean;
            items: components["schemas"]["SyncedItem"][];
            next_cursor: string;
        };
        SyncedItem: components["schemas"]["SyncedNote"] | components["schemas"]["SyncedScreenshot"] | components["schemas"]["SyncedInsight"];
        SyncedNote: {
            /** Format: uuid */
            client_id: string;
            content_id: string;
            created_at: number;
            deleted: boolean;
            platform: components["schemas"]["PlatformEnum"];
            text: string;
            type: components["schemas"]["SyncedNoteTypeEnum"];
            updated_at: number;
            /** Format: double */
            video_timestamp: number;
        };
        /**
         * @description * `youtube` - YouTube
         * @enum {string}
         */
        PlatformEnum: "youtube";
        /**
         * @description * `note` - note
         * @enum {string}
         */
        SyncedNoteTypeEnum: "note";
        SyncedScreenshot: {
            /** Format: uuid */
            client_id: string;
            content_id: string;
            content_type: string;
            created_at: number;
            deleted: boolean;
            height: number;
            image_url: string | null;
            platform: components["schemas"]["PlatformEnum"];
            size_bytes: number;
            status: components["schemas"]["SyncedScreenshotStatusEnum"];
            type: components["schemas"]["SyncedScreenshotTypeEnum"];
            updated_at: number;
            /** Format: double */
            video_timestamp: number;
            width: number;
        };
        /**
         * @description * `pending` - pending
         *     * `committed` - committed
         * @enum {string}
         */
        SyncedScreenshotStatusEnum: "pending" | "committed";
        /**
         * @description * `screenshot` - screenshot
         * @enum {string}
         */
        SyncedScreenshotTypeEnum: "screenshot";
        SyncedInsight: {
            /** Format: uuid */
            client_id: string | null;
            content_id: string;
            deleted: boolean;
            platform: components["schemas"]["PlatformEnum"];
            text: string;
            type: components["schemas"]["SyncedInsightTypeEnum"];
            updated_at: number;
        };
        /**
         * @description * `summary` - summary
         *     * `keypoints` - keypoints
         * @enum {string}
         */
        SyncedInsightTypeEnum: "summary" | "keypoints";
        SyncBadRequest: components["schemas"]["SyncError"] | components["schemas"]["PlainFieldErrors"];
        /** @description Structured non-quota sync error from sync.services.SyncError. */
        SyncError: {
            code: components["schemas"]["SyncErrorCodeEnum"];
            message: string;
            reason: string;
        };
        /**
         * @description * `sync_error` - sync_error
         * @enum {string}
         */
        SyncErrorCodeEnum: "sync_error";
        SyncContentResponse: {
            items: components["schemas"]["SyncedItem"][];
        };
        PushResponse: {
            results: components["schemas"]["PushResult"][];
        };
        PushResult: components["schemas"]["PushAcceptedResult"] | components["schemas"]["PushRejectedResult"];
        PushAcceptedResult: {
            /** Format: uuid */
            client_id: string | null;
            content_id: string;
            item: components["schemas"]["SyncedItem"];
            status: components["schemas"]["PushAcceptedResultStatusEnum"];
            type: components["schemas"]["PushAcceptedResultTypeEnum"];
        };
        /**
         * @description * `applied` - applied
         *     * `unchanged` - unchanged
         *     * `stale` - stale
         * @enum {string}
         */
        PushAcceptedResultStatusEnum: "applied" | "unchanged" | "stale";
        /**
         * @description * `note` - note
         *     * `screenshot` - screenshot
         *     * `summary` - summary
         *     * `keypoints` - keypoints
         * @enum {string}
         */
        PushAcceptedResultTypeEnum: "note" | "screenshot" | "summary" | "keypoints";
        PushRejectedResult: {
            client_id: string | null;
            content_id: string | null;
            errors?: {
                [key: string]: unknown;
            };
            message: string;
            reason: string;
            status: components["schemas"]["PushRejectedResultStatusEnum"];
            type: string | null;
        };
        /**
         * @description * `rejected` - rejected
         * @enum {string}
         */
        PushRejectedResultStatusEnum: "rejected";
        ScreenshotUploadURLResponse: {
            screenshot: components["schemas"]["SyncedScreenshot"];
            status: components["schemas"]["ScreenshotUploadURLResponseStatusEnum"];
            upload: components["schemas"]["ScreenshotUploadInstruction"] | null;
        };
        /**
         * @description * `upload_required` - upload_required
         *     * `already_committed` - already_committed
         * @enum {string}
         */
        ScreenshotUploadURLResponseStatusEnum: "upload_required" | "already_committed";
        ScreenshotUploadInstruction: {
            expires_in: number;
            headers: components["schemas"]["ScreenshotUploadHeaders"];
            method: components["schemas"]["MethodEnum"];
            url: string;
        } | null;
        ScreenshotUploadHeaders: {
            "Content-Type": string;
        };
        /**
         * @description * `PUT` - PUT
         * @enum {string}
         */
        MethodEnum: "PUT";
        ScreenshotCommitResponse: {
            screenshot: components["schemas"]["SyncedScreenshot"];
            status: components["schemas"]["ScreenshotCommitResponseStatusEnum"];
        };
        /**
         * @description * `committed` - committed
         *     * `already_committed` - already_committed
         * @enum {string}
         */
        ScreenshotCommitResponseStatusEnum: "committed" | "already_committed";
        ScreenshotImageURLResponse: {
            expires_in: number;
            image_url: string;
        };
        FileListResponse: {
            files: components["schemas"]["FileResponse"][];
        };
        FileResponse: {
            /** Format: date-time */
            created_date: string;
            /** Format: uuid */
            folder_id: string;
            /** Format: uuid */
            id: string;
            name: string;
            path: string;
            /** Format: double */
            size: number;
        };
        FileUploadResponse: {
            file: components["schemas"]["UploadedFileResponse"];
            status: string;
        };
        /**
         * @description POST /api/files/files/ serializes the unrefreshed File(folder_id=0), rendering '0'
         *     instead of the nil UUID until read back via GET.
         */
        UploadedFileResponse: {
            /** Format: date-time */
            created_date: string;
            folder_id: string;
            /** Format: uuid */
            id: string;
            name: string;
            path: string;
            /** Format: double */
            size: number;
        };
        FileUpdateResponse: {
            /** Format: uuid */
            folder_id: string;
            message: string;
            new_name: string;
        };
        FileDeleteResponse: {
            message: string;
        };
        FolderResponse: {
            /** Format: date-time */
            created_date: string;
            /** Format: uuid */
            id: string;
            items: number;
            name: string;
            /** Format: double */
            size: number;
        };
        FolderCreateBadRequest: components["schemas"]["ErrorMessage"] | components["schemas"]["PlainFieldErrors"];
        FolderUpdateResponse: {
            message: string;
            new_folder_name: string;
            success: boolean;
        };
        FolderDeleteResponse: {
            message: string;
            success: boolean;
        };
        /**
         * @description 207 body when deleting a folder encounters S3 errors.
         *
         *     `files_deleted` and `files_remaining` are present on partial deletion (`success: false`)
         *     and omitted when all files were processed with errors (`success: true`).
         */
        FolderDeleteMultiStatusResponse: {
            files_deleted?: number;
            files_remaining?: number;
            message: string;
            s3_errors: string[];
            success: boolean;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    account_login_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UserLoginRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["UserLoginRequest"];
                "multipart/form-data": components["schemas"]["UserLoginRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoginResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoginBadRequest"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoginUnauthorized"];
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NonFieldErrors"];
                };
            };
        };
    };
    account_profile_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserProfile"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WrappedDetailError"];
                };
            };
        };
    };
    account_profile_partial_update: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["PatchedUserProfileUpdateRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["PatchedUserProfileUpdateRequest"];
                "multipart/form-data": components["schemas"]["PatchedUserProfileUpdateRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserProfile"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountBadRequest"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WrappedDetailError"];
                };
            };
        };
    };
    plans_me_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MyPlanResponse"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
        };
    };
    videos_summary_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SummaryResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlainFieldErrors"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LimitExceeded"];
                };
            };
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SummaryInternalError"];
                };
            };
        };
    };
    videos_chat_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No response body */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    plans_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlanListResponse"];
                };
            };
        };
    };
    billing_catalog_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BillingCatalogResponse"];
                };
            };
        };
    };
    billing_subscription_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SubscriptionResponse"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
        };
    };
    billing_checkout_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CheckoutInputRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["CheckoutInputRequest"];
                "multipart/form-data": components["schemas"]["CheckoutInputRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CheckoutConfigResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlainBadRequest"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CheckoutConflict"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
        };
    };
    billing_checkout_release_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReleaseCheckoutInputRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["ReleaseCheckoutInputRequest"];
                "multipart/form-data": components["schemas"]["ReleaseCheckoutInputRequest"];
            };
        };
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlainBadRequest"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
        };
    };
    billing_cancel_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Msg"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            502: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
        };
    };
    billing_webhook_create: {
        parameters: {
            query?: never;
            header: {
                "Paddle-Signature": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": {
                    [key: string]: unknown;
                };
                "application/x-www-form-urlencoded": {
                    [key: string]: unknown;
                };
                "multipart/form-data": {
                    [key: string]: unknown;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookAccepted"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
        };
    };
    account_signup_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UserRegistrationRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["UserRegistrationRequest"];
                "multipart/form-data": components["schemas"]["UserRegistrationRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SignupResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountBadRequest"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WrappedDetailError"];
                };
            };
        };
    };
    account_change_password_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UserChangePasswordRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["UserChangePasswordRequest"];
                "multipart/form-data": components["schemas"]["UserChangePasswordRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Msg"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountBadRequest"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WrappedDetailError"];
                };
            };
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LimitExceeded"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WrappedDetailError"];
                };
            };
        };
    };
    account_reset_password_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SendPasswordResetEmailRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["SendPasswordResetEmailRequest"];
                "multipart/form-data": components["schemas"]["SendPasswordResetEmailRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Msg"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountBadRequest"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WrappedDetailError"];
                };
            };
        };
    };
    account_reset_password_create_2: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                token: string;
                uid: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UserPasswordResetRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["UserPasswordResetRequest"];
                "multipart/form-data": components["schemas"]["UserPasswordResetRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Msg"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountBadRequest"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WrappedDetailError"];
                };
            };
        };
    };
    account_obtain_token_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TokenObtainPairRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["TokenObtainPairRequest"];
                "multipart/form-data": components["schemas"]["TokenObtainPairRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenPair"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlainBadRequest"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
        };
    };
    account_refresh_token_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TokenRefreshRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["TokenRefreshRequest"];
                "multipart/form-data": components["schemas"]["TokenRefreshRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RefreshedToken"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlainBadRequest"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenRefused"];
                };
            };
        };
    };
    account_logout_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LogoutInputRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["LogoutInputRequest"];
                "multipart/form-data": components["schemas"]["LogoutInputRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Msg"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorOrDetail"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
        };
    };
    account_google_login_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GoogleLoginInputRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["GoogleLoginInputRequest"];
                "multipart/form-data": components["schemas"]["GoogleLoginInputRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoginResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorOrWrappedDetail"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WrappedDetailError"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
        };
    };
    account_verify_email_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                token: string;
                uid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EmailVerificationResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WrappedDetailError"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
        };
    };
    account_resend_verification_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResendVerificationInputRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["ResendVerificationInputRequest"];
                "multipart/form-data": components["schemas"]["ResendVerificationInputRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Msg"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WrappedDetailError"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WrappedDetailError"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NonFieldErrors"];
                };
            };
        };
    };
    account_delete_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["DeleteAccountInputRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["DeleteAccountInputRequest"];
                "multipart/form-data": components["schemas"]["DeleteAccountInputRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountDeleted"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountDeletionBadRequest"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountDeletionRefused"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountDeletionRefused"];
                };
            };
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LimitExceeded"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountDeletionRefused"];
                };
            };
        };
    };
    files_folder_files_retrieve: {
        parameters: {
            query: {
                folder_id: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FolderFilesResponse"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
        };
    };
    files_move_file_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MoveFileInputRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["MoveFileInputRequest"];
                "multipart/form-data": components["schemas"]["MoveFileInputRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MoveFileResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorOrDetail"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
        };
    };
    files_search_files_retrieve: {
        parameters: {
            query?: {
                /** @description `latest`: only the three newest files. */
                keyword?: "latest";
                /** @description Sort by name. */
                order?: "asc" | "desc";
                /** @description Part of the file name, any case. */
                query?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FileSearchResponse"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Message"];
                };
            };
        };
    };
    files_storage_info_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorageInfoResponse"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
        };
    };
    sync_status_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SyncStatusResponse"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LimitExceeded"];
                };
            };
        };
    };
    sync_changes_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SyncChangesResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SyncBadRequest"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            410: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SyncError"];
                };
            };
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LimitExceeded"];
                };
            };
        };
    };
    sync_content_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SyncContentResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlainFieldErrors"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LimitExceeded"];
                };
            };
        };
    };
    sync_push_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PushResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlainFieldErrors"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LimitExceeded"];
                };
            };
        };
    };
    sync_screenshots_upload_url_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ScreenshotUploadURLResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlainFieldErrors"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SyncError"];
                };
            };
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LimitExceeded"];
                };
            };
        };
    };
    sync_screenshots_commit_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ScreenshotCommitResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlainFieldErrors"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SyncError"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SyncError"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SyncError"];
                };
            };
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LimitExceeded"];
                };
            };
        };
    };
    sync_screenshots_image_url_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                client_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ScreenshotImageURLResponse"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SyncError"];
                };
            };
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LimitExceeded"];
                };
            };
        };
    };
    files_files_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FileListResponse"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
        };
    };
    files_files_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FileUploadResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LimitExceeded"];
                };
            };
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
        };
    };
    files_files_destroy: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FileDeleteResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
        };
    };
    files_files_partial_update: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FileUpdateResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
        };
    };
    files_folders_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FolderResponse"][];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
        };
    };
    files_folders_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FolderResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FolderCreateBadRequest"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
        };
    };
    files_folders_destroy: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FolderDeleteResponse"];
                };
            };
            207: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FolderDeleteMultiStatusResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
        };
    };
    files_folders_partial_update: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FolderUpdateResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailError"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorMessage"];
                };
            };
        };
    };
}
