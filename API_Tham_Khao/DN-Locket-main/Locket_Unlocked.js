var ua = $request.headers["User-Agent"] || $request.headers["user-agent"] || "";
var obj = null;
try { obj = JSON.parse($response.body || "{}"); } catch (e) { obj = null; }
if (obj === null || typeof obj !== "object") { $done({}); } else {

if (/locket/i.test(ua) || obj.entries || obj.state) {
    obj.Attention = "Chúc mừng bạn! Vui lòng không sử dụng chúng dưới mục đích thương mại!";
    obj.entries = obj.entries || {};
    // Firebase bỏ qua entries nếu state là NO_CHANGE/EMPTY_CONFIG -> ép thành UPDATE
    if (obj.state !== "UPDATE") { obj.state = "UPDATE"; }

    Object.assign(obj.entries, {
        feature_gates: JSON.stringify({
            app_icon_picker: "enabled",
            camera_roll: "enabled",
            camera_theme: "enabled",
            locket_views: "enabled",
            long_captions: "enabled",
            longer_video: "enabled",
            unlimited_friends: "enabled",
            priority_support: "enabled",
            profile_badge: "enabled",
            remove_ads: "enabled",
            video: "enabled",
            custom_widget_frames: "enabled",
            streak_recovery: "enabled"
        }),
        upsell_features: JSON.stringify({
            app_icon_picker: true,
            camera_roll: true,
            camera_theme: true,
            locket_views: true,
            remove_ads: true,
            custom_widget_frames: true
        }),
        paywall_presentation_config: JSON.stringify({
            uid: "paywall_testflight",
            onboarding: false,
            after_sent_moment: false,
            on_foreground: false,
            interval: 2592000,
            profile_banner: true
        }),
        feature_discovery_popup_config: JSON.stringify({
            tag: "LOCKET GOLD",
            tag_gradient: true,
            tag_style: "gold_gradient",
            title: "Thông Báo !",
            image_url: "https://raw.githubusercontent.com/Two1710/DN-Locket/refs/heads/main/img/banner.png",
            image_link: "https://raw.githubusercontent.com/Two1710/DN-Locket/refs/heads/main/img/banner.png",
            feature_set: [{
                title: "Cao Dương Nghĩa (Two1710) 💛",
                body: "Đã kích hoạt thành công Locket Gold VIP 💛"
            }],
            primary_button_title: "Xong",
            campaign: "locket_gold_activation_success_20261205",
            start_at: "2020-01-01T00:00:00",
            end_at: "2099-12-31T23:59:59",
            use_local_time_zone: true
        }),
        android_subscribe_gold_button_enabled: "false",
        profile_badge_visible: "true",
        lunar_new_year_app_icon_enabled: "true"
    });

    Object.assign(obj.entries, {
        history_ads_mode: "off",
        history_ads_prefetch_count: "0",
        history_ads_prefetch_immediate: "false",
        history_ads_prefetch_reroute: "false",
        history_ads_dynamic_insertion: "false",
        history_ads_refresh_prefetch_on_foreground: "false",
        history_ads_floor_price: "0",
        history_ads_floor_price_att: "0",
        history_ad_log_displayed_on_background: "false",
        history_ads_debug_menu: "false",
        sentry_sample_rate: "0",
        sentry_network_tracing: "false",
        sentry_performance_tracking: "false",
        sentry_trace_sample_rate: "0",
        sentry_profiles_sample_rate: "0"
    });

    Object.assign(obj.entries, {
        camera: JSON.stringify({
            gold_max_duration: 60.0,
            goldMaxDuration: 60.0,
            max_duration: 60.0,
            maxDuration: 60.0,
            ultra_wide: true,
            ultraWide: true,
            volume_button: true,
            volumeButton: true,
            flash_button: true,
            telephoto: true,
            srgb: true,
            lanczos: true,
            quality_mbps: 0.6,
            qualityMbps: 0.6
        }),
        camera_roll: JSON.stringify({
            gold_max_duration: 30.0,
            goldMaxDuration: 30.0,
            video_max_duration: 30.0,
            videoMaxDuration: 30.0,
            max_duration: 30.0,
            maxDuration: 30.0,
            trim_max_duration: 30.0,
            trimMaxDuration: 30.0,
            camera_roll_max_duration: 30.0,
            quality_mbps: 0.6,
            qualityMbps: 0.6,
            flash_button: true
        }),
        live_photos: JSON.stringify({
            capture: true,
            video: true,
            viewing: true,
            catch_up: true,
            widget_looping_mode: "never"
        }),
        camera_filter_config: JSON.stringify({"allows_custom_filters":true,"show_filter_button":true,"sheet_enabled":true,"open_sheet_immediately":true,"sheet_filters":[{"title":{"en":"Goofy"},"filter_ids":["okay_wig","influencer","looks_maxxing","toothless","bye_brows"]},{"title":{"en":"Looks"},"filter_ids":["bowling_ball","blonde_bleached","beard","bob_cut","buns","tatted","mohawk","braces","bye_brows"]},{"title":{"en":"Celebrate"},"filter_ids":["slimed","princess","disco_lights","cash_money","happy_birthday"]},{"title":{"en":"Cute"},"filter_ids":["cutesy","sticker_face","flower_crown","love_bug"]},{"title":{"en":"Costumes"},"filter_ids":["wedding","cowboy_cowgirl","giraffe","clown"]},{"title":{"en":"Holidays"},"filter_ids":["easter_bunney_cutout","easter_chick_cutout","bearded","leprechaun","lucky_face","sweet_hearts","elf_cutout","santa_cutout","frosty"]}],"picker_filters":["okay_wig","influencer","looks_maxxing","toothless","bye_brows","bowling_ball","blonde_bleached","beard","bob_cut","buns","tatted","mohawk","braces","slimed","princess","disco_lights","cash_money","happy_birthday","cutesy","sticker_face","flower_crown","love_bug","wedding","cowboy_cowgirl","giraffe","clown","easter_bunney_cutout","easter_chick_cutout","bearded","leprechaun","lucky_face","sweet_hearts","elf_cutout","santa_cutout","frosty"]}),
        ai_stickers: "true", 
        ai_stickers_enabled: "true",
        ai_filter_upsell: "false",
        stickers_feature_enabled: "true",
        stickers_enabled: "true",
        camera_stickers: "true",
        camera_stickers_enabled: "true",
        camera_sticker_button_enabled: "true",
        camera_filter_storage_bucket: "gs://locket-filters",
        camera_filter_fetch_cache_max_age_seconds: "0",
        camera_roll_preview_enabled: "true",
        camera_roll_video_enabled: "true",
        camera_roll_video_upload_enabled: "true",
        internal_camera_roll_video_upload_enabled: "true",
        longer_camera_roll_videos_enabled: "true",
        video_sound_enabled: "true",
        microphone_enabled: "true",
        camera_microphone_enabled: "true",
        audio_session_deactivation_enabled: "true",
        zoom_enabled: "true",
        upload_main: "false",
        upload_main_image_quality: "0.6",
        upload_main_image_size: "1440",
        upload_thumbnail_image_quality: "0.8",
        upload_thumbnail_image_size: "1020"
    });

    Object.assign(obj.entries, {
        max_friends_count: "999999999",
        friend_limit_mode: "0",
        soft_friend_limit_threshold_count: "999999999",
        show_friend_limit_on_cam: "false",
        signup_max_friends_count: "999999999",
        celebrity_inbox_limit: "999999999",
        celebrity_inbox_enabled: "true",
        celebrity_vip_qr_redemption_enabled: "true",
        friend_limit_geo_override: JSON.stringify({ experiments: {}, area_code_overrides: {} }),
        friends_sheet_locket_count_config: JSON.stringify({ items: [ { threshold: 0, icon_name: "heart" }, { threshold: 1, icon_name: "heart.fill" }, { threshold: 10, emoji: "🤍" }, { threshold: 100, emoji: "💛" }, { threshold: 500, emoji: "❤️‍🔥" }, { threshold: 1000, emoji: "🌟🫶🌟" }, { threshold: 2000, emoji: "✨💟✨" }, { threshold: 5000, emoji: "⚡️😵‍💫⚡" }, { threshold: 10000, emoji: "✨⚡️😱⚡✨" } ]}),
        friend_locket_count_config: JSON.stringify({ items: [ { threshold: 0, icon_name: "heart" }, { threshold: 1, icon_name: "heart.fill" }, { threshold: 10, emoji: "🤍" }, { threshold: 100, emoji: "💛" }, { threshold: 500, emoji: "❤️‍🔥" }, { threshold: 1000, emoji: "✨💗✨" }, { threshold: 2000, emoji: "✨️⭐️✨" }, { threshold: 5000, emoji: "✨💎✨" }, { threshold: 10000, emoji: "✨🔐💛✨" } ]}),
        new_friends_monitoring_enabled: "true",
        improved_friend_suggestions: "true",
        show_friend_suggestions_by_default: "true",
        emoji_friend_suggestions: "true",
        prompt_contact_permissions_on_search: "true",
        populate_phone_numbers_from_suggest_friends: "true",
        hide_friends_enabled: "true",
        hide_invite_links: "false",
        hide_skip_contacts: "true",
        show_all_contacts: "true",
        show_invite_suggestions: "true",
        show_no_friends_bottom_sheet: "false",
        signup_allow_skip_add_friends: "true",
        signup_custom_profile_picture: "true",
        user_data_export_enabled: "true",
        username_suggestions_enabled: "true",
    });

    try {
        var streak = JSON.parse(obj.entries.streak_config || "{}");
        streak.minimum_recovery_count = 0;
        streak.minimum_display_count = 0;
        obj.entries.streak_config = JSON.stringify(streak);
    } catch (e) {}

    Object.assign(obj.entries, {
        moment_views_enabled: "true",
        moment_views_v2: "true",
        record_moment_views: "true",
        notify_moment_views: "true",
        get_moment_views_as_cloud_function: "true",
        moment_reactions_v2: "true",
        chat_reactions_enabled: "true",
        conversation_reactions: "true",
        typing_indicators_enabled: "true",
        unsend_message_enabled: "true",
        reply_prototype_enabled: "true",
        messages_integration: "true",
        conversations_enabled: "true",
        fetch_moments_in_conversation: "true",
        hide_chat_button: "false",
        groups_enabled: "true",
        groups_feature_mode: "enabled",
        camera_filter: "true",
        camera_filters_enabled: "true",
        camera_filter_enabled: "true",
        camera_filter_sheet_enabled: "true",
        group_contact_invites_enabled: "true",
        groups_onboarding_accept_invite_preview_enabled: "true",
        chat_hyperlink_enabled_mode: "always_enabled",
        send_to_self_only_mode: "always_enabled",
        time_travel_rewind_v2_enabled: "true",
        conversation_drafts_enabled: "true",
        calendar_delete_moment_enabled: "true",
        calendar_rewind_enabled: "true",
        locket_yearbook_story_sharing_encouraged: "true",
        rollcall_enabled: "true",
        rollcall_comment_actions: "true",
        rollcall_profile_button: "true",
        rollcall_prompt_export_after_share: "true",
        rollcall_confirm_skip_tagging: "true",
        rollcall_profile_memories_enabled: "true",
        rollcall_tap_to_tag_enabled: "true",

        debug_section_in_profile_menu: "true",
        private_mode: "true",
        private_mode_enabled: "true",
        enable_private_mode: "true",
        is_private_mode_enabled: "true",
        viewer_mode: "true",
        viewer_mode_enabled: "true",
        enable_viewer_mode: "true",
        close_friends: "true",
        close_friends_enabled: "true",
        enable_close_friends: "true",
        parent_center: "true",
        poll_caption: "true",
        poll_caption_enabled: "true",
        review_caption_enabled: "true",
        breaking_news_caption_enabled: "true",
        weather_caption_enabled: "true",
        join_community_enabled: "true",
        community_requirements: JSON.stringify({ photos_sent: 0, friends_added: 0 }),
        group_scrapbook_config: JSON.stringify({ enabled: true, locked_state_enabled: false, moment_limit: 99 }),
        birthday_feature_config: JSON.stringify({ profile_menu: true, prompt_interval: 1209600, show_frame: true }),
        profile_friends_button: JSON.stringify({ enabled: true }),
        capture_classification_config: JSON.stringify({ detection: true, debug_caption: false, expanded_sheet_legacy_support: true, display_reaction_suggestions: true }),
        rollcall_comment_replies: "true",
        rollcall_live_activity_enabled: "true",
        rollcall_history_dedup_enabled: "true",
        rollcall_banner_treatment: "image_stack",
        rollcall_invite_link_preview_style: "spread",
        rollcall_share_templates: JSON.stringify({ templates: ["bold","pop_off","stacking","full_screen","shadow_box","collage","pop_collage"], random_order: true }),
        rollcall_tag_friend_sheet_config: JSON.stringify({ enabled: true, suggestion_mode: "none" }),
        rollcall_live_activity_config: JSON.stringify({ empty_previews_by_default: true }),
        rollcall_banner_config: JSON.stringify({ display_mode: "active", start_at: "2020-01-01T00:00:00Z", end_at: "2099-12-31T23:59:59Z", recurring_schedule: null }),
        rollcall_badge_refresh_config: JSON.stringify({ ttl: { sunday: 0, monday: 7200, tuesday: 7200, wednesday: 7200, thursday: 7200, friday: 7200, saturday: 7200 }, disabled_days: [] }),
    });

    Object.assign(obj.entries, {
        widget_frame_event_max_images: "5",
        android_widget_frame_event_enabled: "true",
        widget_badge_enabled: "true",
        widget_badge_v2: "true",
        widget_stale_state_enabled: "false",
        widget_last_sent_indicator: "false",
        widget_sync_token_reload_mode: "clearTokenNever",
        widget_frame_event: JSON.stringify({
            uid: "midautumn_2026",
            url: "https://i.ibb.co/1Yt1Dzzy/Shin-chan-1.png",
            use_local_time_zone: true,
            placement: "below",
            start_at: "2020-01-01T00:00:00",
            end_at: "2099-12-31T23:59:59"
        }),
        live_activity_onboarding: "true",
        live_activity_onboarding_variant: "friending",
        register_live_activity_push_to_start_token: "true",
        live_activity_remove_stale_start_token: "true",
        notification_preferences_live_activities: "true",
        notification_preferences: "true",
        notification_reply_body_visible: "true",
        prompt_notification_permissions_after_friending: "true",
        activity_bar_enabled: "true",
        journal_activity_bar_enabled: "true",
        journal_settings: JSON.stringify({
            debug_menu_enabled: true,
            focus_animation: false,
            compact_header: true,
            friends_button: false,
            reverse_scroll_direction: false,
            streak_visualization: true,
            streak_visualization_style: "gradient",
            streak_header_minimum_count: 0,
            streak_visualization_minimum_count: 2,
            overlay_indicators: { location: false, music: true, static_content: true, weather: true }
        }),
        qr_code_config: JSON.stringify({ profile_enabled: true, scanning_enabled: true }),
        custom_profile_pics: "true",
        profile_menu_v2_enabled: "true"
    });

    Object.assign(obj.entries, {
        cdn_domain_replacements: JSON.stringify({ "firebasestorage.googleapis.com": "cdn.locketcamera.com" }),
        cdn_domain_replacements_video: "true",
        storage_bucket: "gs://locket-img",
        storage_bucket_video: "gs://locket-video",
        image_cache_max_age_sec: "157680000",
        image_cache_max_size: "400000000",
        history_cache_age_days: "1000",
        user_cache_max_age_sec: "691200",
        friends_cache_max_age_sec: "2592000",
        image_fetch_cache: "true",
        image_cache_use_shared: "true",
        use_doc_dir_for_image_cache: "true",
        efficient_history_cache_invalidation: "true",
        timestamp_based_history_fetches: "true",
        get_latest_moment_v2: "true",
        fetch_users_from_cloud_function: "true",
        refresh_interval: "60",
        firestore_refresh_v2: "true",
        firestore_refresh_v3: "true",
        keychain_access_retries: "true",
        blocked_users_cached_sync_enabled: "true",
        beta_features_enabled: "true",
        join_testflight_enabled: "true",
        safety_center: "true",
        help_center: "true",
        support_v2: "true",
        privacy_choices_setting: "true",
        request_att_permission: "true",
        invite_link_preview_variant: "4",
        share_history_config: JSON.stringify({ prompt_enabled: false, fetching_enabled: true }),
        share_history_prompt_enabled: "false",
        use_thumbnails_for_sharing: "true",
        use_thumbnails_in_timeline: "true",
        persist_onboarding_step: "true",
        onboarding_contact_permission_step: "true",
    });

    Object.assign(obj.entries, {
        overlay_navigator_enabled: "true",
        overlays_v2_config: JSON.stringify({ suggestions_enabled: true }),
        captions_enabled: "true",
        music_caption_enabled: "true",
        music_caption_song_preview_enabled: "true",
        link_caption_enabled: "true",
        link_caption_link_enabled: "true",
        links_enabled: "true",
        link_enabled_mode: "enabled",
        overlays_send_enabled: "true",
        caption_interaction_tips_enabled: "true",
        overlays_config: JSON.stringify({ legacy_captions_enabled: true, send_enabled: true, view_enabled: true }),
        overlay_dynamic_captions: JSON.stringify([
            "standard", "link", "poll", "color_palette", "review", "music", "location",
            "weather", "time", "streak", "star_sign", "party_time", "locket_count",
            "good_morning", "goodnight", "ootd", "miss_you", "custom", "halloween_2026"
        ]),
        overlay_items: JSON.stringify([
            
            {
                section: "🎨 General",
                items: [
                    { overlay_id: "caption:standard", source: "local", caption: { type: "standard" } },
                    { overlay_id: "caption:link", source: "local", caption: { type: "link" } },
                    { overlay_id: "caption:review", source: "local", caption: { type: "review" } },
                    { overlay_id: "caption:poll", source: "local", caption: { type: "poll" } },
                    { overlay_id: "caption:music", source: "local", caption: { type: "music" } },
                    { overlay_id: "caption:location", source: "local", caption: { type: "location" } },
                    { overlay_id: "caption:weather", source: "local", caption: { type: "weather" } },
                    { overlay_id: "caption:time", source: "local", caption: { type: "time" } },
                    { overlay_id: "caption:streak", source: "local", caption: { type: "streak" } },
                    { overlay_id: "caption:star_sign", source: "local", caption: { type: "star_sign" } },
                    { overlay_id: "caption:color_palette", source: "local", caption: { type: "color_palette" } },
                    { overlay_id: "caption:quote", source: "local", caption: { type: "quote" } },
                    { overlay_id: "caption:breaking_news", source: "local", caption: { type: "breaking_news" } },
                    { overlay_id: "caption:locket_count", source: "local", caption: { type: "locket_count" } },
                ]
            },
            {
                section: "🎨 Holiday Caption",
                items: [
                    { overlay_id: "caption:winter_2026", source: "remote", caption: { background: { colors: ["#E8F9FF", "#ADE5F2", "#76CBDD"] }, icon: { type: "sf_symbol", data: "snowflake", color: "#69B9DA" }, max_lines: 1, text: "Xin chào Mùa Đông", localized_text: { en: "Hello Winter", vi: "Xin chào Mùa Đông", vn: "Xin chào Mùa Đông" }, text_color: "#164E63", type: "static_content", effect: "snow", suggested_reactions: ["❄️", "☃️", "🥶", "🤍"] } },
                    { overlay_id: "caption:halloween_2026", source: "remote", caption: { background: { colors: ["#150804", "#C8540D"] }, icon: { type: "image", data: "https://storage.googleapis.com/locket-public/journal_calendar_assets/holiday_indicators/halloween_indicator%403x.png", source: "url" }, max_lines: 1, text: "Halloween", localized_text: { en: "Halloween", vn: "Halloween" }, text_color: "#FFB182", type: "static_content" } },
                    { overlay_id: "caption:autumn_2026", source: "remote", caption: { background: { colors: ["#FFE0A0", "#F6A53A"] }, icon: { data: "🍂", type: "emoji" }, max_lines: 1, text: "Xin chào Mùa Thu", localized_text: { en: "Xin chào Mùa Thu", vn: "Xin chào Mùa Thu" }, text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:christmas_eve_2026", source: "remote", caption: { background: { colors: ["#2FA85F", "#176B3A"] }, icon: { data: "🕯️", type: "emoji" }, max_lines: 1, text: "Giáng sinh an lành", localized_text: { en: "Giáng sinh an lành", vn: "Giáng sinh an lành" }, text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:christmas_day_2026", source: "remote", caption: { background: { colors: ["#E53935", "#A81818"] }, icon: { data: "🎄", type: "emoji" }, max_lines: 1, text: "Giáng sinh an lành", localized_text: { en: "Giáng sinh an lành", vn: "Giáng sinh an lành" }, text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:new_years_eve_2026", source: "remote", caption: { background: { colors: ["#FFC64B", "#FFEDBF"] }, icon: { data: "🥂", type: "emoji" }, max_lines: 1, text: "Xin chào 2027!", localized_text: { en: "Xin chào 2027!", vn: "Xin chào 2027!" }, text_color: "#643F00", type: "static_content" } },
                    { overlay_id: "caption:new_years_day_2027", source: "remote", caption: { background: { colors: ["#3B00EC", "#823FFF"] }, icon: { data: "💫", type: "emoji" }, max_lines: 1, text: "Xin chào 2027!", localized_text: { en: "Xin chào 2027!", vn: "Xin chào 2027!" }, text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:new_years_day_2027_alternate", source: "remote", caption: { background: { colors: ["#FF0062", "#FF783F"] }, max_lines: 1, text: "2027", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:no_memory", source: "remote", caption: { background: { image: { type: "image", data: "https://public.locketcamera.com/locket-public/overlays/forgotten_island/forgotten_island_bg.png", source: "url" }, colors: ["#1A1A2E", "#16213E"] }, max_lines: 1, text: "NO MEMORY LEFT BEHIND", text_color: "#FFFFFFE6", type: "static_content" } },
                ]
            },
            {
                section: "🎨 Decorative by Locket",
                items: [
                    { overlay_id: "caption:toi_nho_em", source: "remote", caption: { background: { colors: ["#FFFFFF", "#6D9EEB"] }, max_lines: 1, text: "보고 싶어 🥺", text_color: "#000000E6", type: "static_content" } },
                    { overlay_id: "caption:party_time", source: "remote", caption: { background: { colors: ["#5EFFF5", "#FCFF57"] }, icon: { data: "🪩", type: "emoji" }, max_lines: 1, text: "Party Time!", text_color: "#000000E6", type: "static_content" } },
                    { overlay_id: "caption:good_morning", source: "remote", daily_start_hour: 5, daily_end_hour: 10, caption: { background: { colors: ["#EF7402", "#EABF0F"] }, icon: { data: "☀️", type: "emoji" }, max_lines: 1, text: "Good morning", text_color: "#FFFFFFE5", type: "static_content" } },
                    { overlay_id: "caption:goodnight", source: "remote", daily_start_hour: 19.5, daily_end_hour: 24, caption: { background: { colors: ["#370C6F", "#575CD4"] }, icon: { data: "🌙", type: "emoji" }, max_lines: 1, text: "Goodnight", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:miss_you", source: "remote", caption: { background: { colors: ["#EC0C00", "#FF493F"] }, icon: { data: "🥰", type: "emoji" }, max_lines: 1, text: "Miss you", text_color: "#FFFFFFDB", type: "static_content" } },
                    { overlay_id: "caption:ootd", source: "remote", caption: { background: { colors: ["#FFFFFF", "#DBDBDB"] }, icon: { data: "🕶", type: "emoji" }, max_lines: 1, text: "OOTD", text_color: "#101010E6", type: "static_content" } },
                ]
            },
            {
                section: "❄️ Hiệu Ứng Tuyết Rơi",
                items: [
                    {"overlay_id": "caption:x7c2a9f1", "source": "remote", "caption": {"type": "static_content", "text": "Lạnh vcl cần người ôm", "text_color": "#FFFFFF", "max_lines": 1, "effect": "snow", "suggested_reactions": ["🥶", "❄️", "🫶", "☕"], "background": {"colors": ["#1D4ED8", "#0F172A"], "material_blur": "thin"}, "icon": {"type": "emoji", "data": "🥶"}}, "sort_order": 13},
                    {"overlay_id": "caption:x3b8e4d2", "source": "remote", "caption": {"type": "static_content", "text": "Mưa buồn overthinking vãi ò", "text_color": "#E0F2FE", "max_lines": 1, "effect": "snow", "suggested_reactions": ["😭", "🌧️", "🎧", "💔"], "background": {"colors": ["#1E3A5F", "#0B132B"], "material_blur": "regular"}, "icon": {"type": "emoji", "data": "🌧️"}}, "sort_order": 14},
                    {"overlay_id": "caption:x9f1c6a3", "source": "remote", "caption": {"type": "static_content", "text": "Dịu keo vậy ai chịu nổi", "text_color": "#4A0E2E", "max_lines": 1, "effect": "snow", "suggested_reactions": ["🌸", "🥰", "🫶", "🤍"], "background": {"colors": ["#FF9EBB", "#FFD6E7"]}, "icon": {"type": "emoji", "data": "🌸"}}, "sort_order": 15},
                    {"overlay_id": "caption:x5e2d8b4", "source": "remote", "caption": {"type": "static_content", "text": "Đéo ngủ được nghe nhạc chill", "text_color": "#FFFFFF", "max_lines": 1, "effect": "snow", "suggested_reactions": ["😴", "🎧", "💜", "🌙"], "background": {"colors": ["#6D28D9", "#1E1B4B"]}, "icon": {"type": "emoji", "data": "🎧"}}, "sort_order": 16},
                    {"overlay_id": "caption:x8a4f1c5", "source": "remote", "caption": {"type": "static_content", "text": "Đỉnh nóc kịch trần mấy ní ơi", "text_color": "#FFFFFF", "max_lines": 1, "effect": "snow", "suggested_reactions": ["🥳", "🎆", "🔥", "💯"], "background": {"colors": ["#EC4899", "#7C3AED"]}, "icon": {"type": "emoji", "data": "🥳"}}, "sort_order": 17},
                    {"overlay_id": "caption:x2d7b5e6", "source": "remote", "caption": {"type": "static_content", "text": "Mê chữ ê kéo dài vcl", "text_color": "#FFFFFF", "max_lines": 1, "effect": "snow", "suggested_reactions": ["😻", "💗", "🥰", "💋"], "background": {"colors": ["#FF416C", "#FF85A2"]}, "icon": {"type": "emoji", "data": "😻"}}, "sort_order": 18},
                    {"overlay_id": "caption:x6c3e9a7", "source": "remote", "caption": {"type": "static_content", "text": "Cú đêm hệ đéo biết ngủ", "text_color": "#E0E7FF", "max_lines": 1, "effect": "snow", "suggested_reactions": ["👻", "🌙", "✨", "💀"], "background": {"colors": ["#312E81", "#090D24"]}, "icon": {"type": "emoji", "data": "🌙"}}, "sort_order": 19},
                    {"overlay_id": "caption:x4d8b1e8", "source": "remote", "caption": {"type": "static_content", "text": "Rớt liêm sỉ nhưng vui là được", "text_color": "#FFFFFF", "max_lines": 1, "effect": "snow", "suggested_reactions": ["🤡", "😂", "🎉", "💀"], "background": {"colors": ["#9333EA", "#EC4899"]}, "icon": {"type": "emoji", "data": "🤡"}}, "sort_order": 20},
                    {"overlay_id": "caption:x9a1b2c9", "source": "remote", "caption": {"type": "static_content", "text": "Bật chế độ vô tri kệ mẹ đời", "text_color": "#FFFFFF", "max_lines": 1, "effect": "snow", "suggested_reactions": ["🤯", "🌌", "✨", "💀"], "background": {"colors": ["#4338CA", "#0F172A"]}, "icon": {"type": "emoji", "data": "🌌"}}, "sort_order": 21},
                    {"overlay_id": "caption:x0b2c3da", "source": "remote", "caption": {"type": "static_content", "text": "Slay cháy phố vcl luôn á", "text_color": "#FFFFFF", "max_lines": 1, "effect": "snow", "suggested_reactions": ["🔥", "💯", "⚡", "😍"], "background": {"colors": ["#F97316", "#DC2626"]}, "icon": {"type": "emoji", "data": "🔥"}}, "sort_order": 22},
                    {"overlay_id": "caption:x1c3d4eb", "source": "remote", "caption": {"type": "static_content", "text": "Chạy deadline sml cứu tao", "text_color": "#E6FFFF", "max_lines": 1, "effect": "snow", "suggested_reactions": ["🫠", "💀", "😭", "☕"], "background": {"colors": ["#0EA5E9", "#1E293B"]}, "icon": {"type": "emoji", "data": "🫠"}}, "sort_order": 23},
                    {"overlay_id": "caption:x2d4e5fc", "source": "remote", "caption": {"type": "static_content", "text": "Flex nhẹ cái nết hệ Gold", "text_color": "#FFF7D1", "max_lines": 1, "effect": "snow", "suggested_reactions": ["👑", "💛", "💎", "🔥"], "background": {"colors": ["#D97706", "#451A03"]}, "icon": {"type": "emoji", "data": "👑"}}, "sort_order": 24},
                ]
            },
            {
                section: "✨ Neon & VIP",
                items: [
                    {"overlay_id": "caption:b6e7a8b9", "source": "remote", "caption": {"type": "static_content", "text": "Lạnh lùng boy nhưng lụy vãi", "text_color": "#EAF8FF", "max_lines": 1, "effect": "snow", "suggested_reactions": ["✨", "❄️", "🥶", "😭"], "background": {"colors": ["#0284C7", "#0F172A"]}, "icon": {"type": "sf_symbol", "data": "snowflake", "sfSymbol": "snowflake", "color": "#BAE6FD"}}, "sort_order": 30},
                ]
            },
            {
                section: "🧊 Kính Mờ & Cute",
                items: [
                    {"overlay_id": "caption:g1a4e8c2", "source": "remote", "caption": {"type": "static_content", "text": "Bao trà sữa đi rồi thương", "text_color": "#FFFFFF", "max_lines": 1, "suggested_reactions": ["🧋", "🥺", "💗", "🫶"], "background": {"colors": ["#FF6B9D55", "#FF2D6E40"], "material_blur": "ultra_thin"}, "icon": {"type": "emoji", "data": "🧋"}}, "sort_order": 33},
                    {"overlay_id": "caption:g2b5f9d3", "source": "remote", "caption": {"type": "static_content", "text": "Hết cứu rồi mấy má ơi", "text_color": "#FFFFFF", "max_lines": 1, "suggested_reactions": ["💀", "😂", "😭", "🤡"], "background": {"colors": ["#FF6A0055", "#EE097940"], "material_blur": "thin"}, "icon": {"type": "emoji", "data": "💀"}}, "sort_order": 34},
                    {"overlay_id": "caption:g3c6a1e4", "source": "remote", "caption": {"type": "static_content", "text": "Kiếp nạn thứ 82 trong ngày", "text_color": "#FFFFFF", "max_lines": 1, "effect": "snow", "suggested_reactions": ["🐻", "❄️", "😭", "🫶"], "background": {"colors": ["#38BDF848", "#1E3A8A55"], "material_blur": "regular"}, "icon": {"type": "emoji", "data": "🐻"}}, "sort_order": 35},
                    {"overlay_id": "caption:g4d7b2f5", "source": "remote", "caption": {"type": "static_content", "text": "Cơm chó ít thôi mấy đứa ơi", "text_color": "#FFFFFF", "max_lines": 1, "suggested_reactions": ["😈", "🐶", "💔", "😂"], "background": {"colors": ["#A855F750", "#3B82F648"], "material_blur": "thick"}, "icon": {"type": "emoji", "data": "😈"}}, "sort_order": 36},
                    {"overlay_id": "caption:g5e8c3a6", "source": "remote", "caption": {"type": "static_content", "text": "Thỏ trắng vô tội đéo biết gì đâu", "text_color": "#FFFFFF", "max_lines": 1, "suggested_reactions": ["🐇", "🥰", "🤍", "🌸"], "background": {"colors": ["#F472B650", "#FBCFE838"], "material_blur": "ultra_thin"}, "icon": {"type": "emoji", "data": "🐇"}}, "sort_order": 37},
                    {"overlay_id": "caption:g6f9d4b7", "source": "remote", "caption": {"type": "static_content", "text": "Chưa hết tháng đã cháy túi vcl", "text_color": "#FFF7CC", "max_lines": 1, "suggested_reactions": ["💸", "😭", "💀", "🙏"], "background": {"colors": ["#10B98150", "#065F4658"], "material_blur": "regular"}, "icon": {"type": "emoji", "data": "💸"}}, "sort_order": 38},
                    {"overlay_id": "caption:g7a0e5c8", "source": "remote", "caption": {"type": "static_content", "text": "Sáng mở mắt là muốn ngủ lại", "text_color": "#FFFFFF", "max_lines": 1, "suggested_reactions": ["🐥", "😴", "🥱", "💛"], "background": {"colors": ["#FBBF2450", "#F59E0B40"], "material_blur": "thin"}, "icon": {"type": "emoji", "data": "🐥"}}, "sort_order": 39},
                    {"overlay_id": "caption:g8b1f6d9", "source": "remote", "caption": {"type": "static_content", "text": "Nhìn cái mặt uy tín vãi chưởng", "text_color": "#FFF7CC", "max_lines": 1, "suggested_reactions": ["🐸", "😏", "😂", "💯"], "background": {"colors": ["#F59E0B52", "#78350F5E"], "material_blur": "ultra_thick"}, "icon": {"type": "emoji", "data": "🐸"}}, "sort_order": 40},
                ]
            },
            {
                section: "🎨 Tình yêu & Cơm chó 💕",
                items: [
                    { overlay_id: "caption:em_nho_anhh", source: "remote", caption: { background: { colors: ["#FF6B81", "#FF8E9E", "#FFB3C6"] }, icon: { data: "🥺", type: "emoji" }, max_lines: 1, text: "em nhớ anhh", text_color: "#8C1938", type: "static_content" } },
                    { overlay_id: "caption:nho_anh_phien", source: "remote", caption: { background: { colors: ["#F0B5CB", "#F6D0DF", "#DCCAF0"] }, icon: { data: "🥺", type: "emoji" }, max_lines: 1, text: "nhớ anh tới mức hơi phiền", text_color: "#70445A", type: "static_content" } },
                    { overlay_id: "caption:i_love_you", source: "remote", caption: { background: { colors: ["#FF8FAB", "#FFC2D1", "#FFE5EC"] }, icon: { data: "💗", type: "emoji" }, max_lines: 1, text: "i love you", text_color: "#8A304F", type: "static_content" } },
                    { overlay_id: "caption:yeu_cuc_dang", source: "remote", caption: { background: { colors: ["#F2B5C8", "#F8D5D9", "#F6E5D2"] }, icon: { data: "🎀", type: "emoji" }, max_lines: 1, text: "yêu cục dàng", text_color: "#754454", type: "static_content" } },
                    { overlay_id: "caption:yeu_emmm", source: "remote", caption: { background: { colors: ["#F2AFC6", "#F7C9D9", "#E5CFF4"] }, icon: { data: "💗", type: "emoji" }, max_lines: 1, text: "Yeu Emmm", text_color: "#70445C", type: "static_content" } },
                    { overlay_id: "caption:yeu_anhhh", source: "remote", caption: { background: { colors: ["#B8C9F2", "#D5DDF8", "#E8CFF0"] }, icon: { data: "🫶", type: "emoji" }, max_lines: 1, text: "Yeu Anhhh", text_color: "#414C72", type: "static_content" } },
                    { overlay_id: "caption:baby_love", source: "remote", caption: { background: { colors: ["#FFB6C1", "#FF69B4", "#FF1493"] }, icon: { data: "🧸", type: "emoji" }, max_lines: 1, text: "Baby Love 💖", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:muon_duoc_om", source: "remote", caption: { background: { colors: ["#FF9A9E", "#FECFEF"] }, icon: { data: "🫂", type: "emoji" }, max_lines: 1, text: "Muốn được ôm", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:cho_hun_mieng", source: "remote", caption: { background: { colors: ["#F3AFC7", "#F8D0D8", "#F4C9BB"] }, icon: { data: "😘", type: "emoji" }, max_lines: 1, text: "cho hun miếng coi", text_color: "#754252", type: "static_content" } },
                    { overlay_id: "caption:me_anh_me_ngu", source: "remote", caption: { background: { colors: ["#C4C8EF", "#DED3F4", "#EBCDE4"] }, icon: { data: "💤", type: "emoji" }, max_lines: 1, text: "mê anh hơn mê ngủ", text_color: "#4F4770", type: "static_content" } },
                    { overlay_id: "caption:be_be_can_do", source: "remote", caption: { background: { colors: ["#FF8FAB", "#FFC2D1", "#FFE5EC"] }, icon: { data: "🎀", type: "emoji" }, max_lines: 1, text: "em bé cần được dỗ", text_color: "#812D4A", type: "static_content" } },
                    { overlay_id: "caption:iu_thi_noi", source: "remote", caption: { background: { colors: ["#FFD166", "#FFE8A3", "#FFF3D0"] }, icon: { data: "🤭", type: "emoji" }, max_lines: 1, text: "iu thì nói, đừng có ngại", text_color: "#704510", type: "static_content" } },
                    { overlay_id: "caption:iu_hong_thi_bao", source: "remote", caption: { background: { colors: ["#FF6B6B", "#FF9999", "#FFD1C9"] }, icon: { data: "🎀", type: "emoji" }, max_lines: 1, text: "iu hong thì bảo", text_color: "#812626", type: "static_content" } },
                    { overlay_id: "caption:anh_thuong_em", source: "remote", caption: { background: { colors: ["#A0C4FF", "#BDE0FE", "#DFF3FF"] }, icon: { data: "🥹", type: "emoji" }, max_lines: 1, text: "anh có thương em thiệt hong", text_color: "#23466F", type: "static_content" } },
                    { overlay_id: "caption:yeu_em_nhiem_vu", source: "remote", caption: { background: { colors: ["#B7E4C7", "#D8F3DC", "#F0FFF1"] }, icon: { data: "🫡", type: "emoji" }, max_lines: 1, text: "yêu em là nhiệm vụ cả đời", text_color: "#24563A", type: "static_content" } },
                    { overlay_id: "caption:crush_nhin", source: "remote", caption: { background: { colors: ["#CDB4DB", "#E2CFEA", "#F3E5F5"] }, icon: { data: "🫠", type: "emoji" }, max_lines: 1, text: "crush nhìn em một cái là xong", text_color: "#593B68", type: "static_content" } },
                    { overlay_id: "caption:ngoai_le_cua_em", source: "remote", caption: { background: { colors: ["#80CBC4", "#B2DFDB", "#E0F2F1"] }, icon: { data: "🫶", type: "emoji" }, max_lines: 1, text: "anh là ngoại lệ của em", text_color: "#205953", type: "static_content" } },
                    { overlay_id: "caption:dang_ban_tuong_tu", source: "remote", caption: { background: { colors: ["#1A2980", "#26D0CE"] }, icon: { data: "💭", type: "emoji" }, max_lines: 1, text: "Đang bận tương tư", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:mac_bay_tinh_yeu", source: "remote", caption: { background: { colors: ["#EE9CA7", "#FFDDE1"] }, icon: { data: "💘", type: "emoji" }, max_lines: 1, text: "Mắc bẫy tình yêu", text_color: "#000000E6", type: "static_content" } },
                    { overlay_id: "caption:minh_cuoi_nhau", source: "remote", caption: { background: { colors: ["#F0B8CD", "#F7D4DF", "#E7C9EF"] }, icon: { data: "💍", type: "emoji" }, max_lines: 1, text: "hông ấy mình cưới nhau đi", text_color: "#70465B", type: "static_content" } },
                    { overlay_id: "caption:wedding_time", source: "remote", caption: { background: { colors: ["#FFE4E1", "#E73C7E"] }, icon: { data: "💍", type: "emoji" }, max_lines: 1, text: "Wedding Time!", localized_text: { en: "Wedding Time!", vn: "Đám cưới nè!" }, text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:dating_time", source: "remote", caption: { background: { colors: ["#E91E63", "#F44336"] }, icon: { data: "💕", type: "emoji" }, max_lines: 1, text: "Dating Time!", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:tuong_love_hoa_ra_lop", source: "remote", caption: { background: { colors: ["#C9184A", "#FF4D6D", "#FFB3C6"] }, icon: { data: "❤️‍🩹", type: "emoji" }, max_lines: 1, text: "Tưởng love hoá ra lốp", text_color: "#64152F", type: "static_content" } },
                    { overlay_id: "caption:cam_thay_hanh_phuc", source: "remote", caption: { background: { colors: ["#EC407A", "#F8BBD0"] }, icon: { data: "🇻🇳", type: "emoji" }, max_lines: 1, text: "Cảm thấy hạnh phúc", localized_text: { en: "Feeling Happy", vn: "Cảm thấy hạnh phúc" }, text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:cho_anh_chut_thoi", source: "remote", caption: { background: { colors: ["#F4A6B7", "#F6BFA6", "#F8D9A0"] }, icon: { data: "heart.fill", type: "sf_symbol", color: "#E85D75" }, max_lines: 1, text: "Chờ anh chút thôi", text_color: "#593744", type: "static_content" } },
                ]
            },
            {
                section: "🎨 Gen Z & Xéo xắt 💅",
                items: [
                    { overlay_id: "caption:feeling_cute", source: "remote", caption: { background: { colors: ["#F8BBD0", "#E91E63"] }, icon: { data: "🌷", type: "emoji" }, max_lines: 1, text: "Feeling Cute", localized_text: { en: "Feeling Cute", vn: "Cảm thấy dthw" }, text_color: "#FFFFFFE5", type: "static_content" } },
                    { overlay_id: "caption:cutie_pie", source: "remote", caption: { background: { colors: ["#FFDEE9", "#FFB6C1", "#FF9AA2"] }, icon: { data: "🎀", type: "emoji" }, max_lines: 1, text: "Cutie Pie 🌸", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:hello_kitty", source: "remote", caption: { background: { colors: ["#FFD1DC", "#FFB7C5", "#FFC0CB"] }, icon: { data: "🌸", type: "emoji" }, max_lines: 1, text: "Hello Kitty 🐱", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:ngoan_xinh_iu", source: "remote", caption: { background: { colors: ["#F3C1D4", "#F8DDE5", "#E8CFF0"] }, icon: { data: "💗", type: "emoji" }, max_lines: 1, text: "ngoan xinh iu của ai đây", text_color: "#71465D", type: "static_content" } },
                    { overlay_id: "caption:xinh_dep_tuyet_voi", source: "remote", caption: { background: { colors: ["#FC5C7D", "#6A82FB"] }, icon: { data: "💅", type: "emoji" }, max_lines: 1, text: "Xinh đẹp tuyệt vời", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:hom_nay_slay", source: "remote", caption: { background: { colors: ["#C5B5E8", "#DDD0F2", "#F0C9DD"] }, icon: { type: "sf_symbol", data: "sparkles", color: "#514368" }, max_lines: 1, text: "hôm nay cũng slay", text_color: "#514368", type: "static_content" } },
                    { overlay_id: "caption:tinh_hoa_hoi_tu", source: "remote", caption: { background: { image: { type: "image", data: "star_sign_background", source: "local" }, colors: ["#FFD700", "#FF8C00"] }, icon: { type: "sf_symbol", data: "wand.and.sparkles", color: "#000000E6" }, max_lines: 1, text: "Tinh hoa hội tụ", text_color: "#000000E6", type: "static_content" } },                    
                    { overlay_id: "caption:xinh_gai_an_phim_1", source: "remote", caption: { background: { colors: ["#F77062", "#FE5196"] }, icon: { data: "💅", type: "emoji" }, max_lines: 1, text: "Xinh gái ấn phím 1", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:xinh_la_tai_nang", source: "remote", caption: { background: { colors: ["#F0B5CA", "#F5D2DD", "#EAD1F0"] }, icon: { data: "🎀", type: "emoji" }, max_lines: 1, text: "xinh là một loại tài năng", text_color: "#70435B", type: "static_content" } },
                    { overlay_id: "caption:dep_trai_co_gi_sai", source: "remote", caption: { background: { colors: ["#FF5722", "#FFC107"] }, icon: { data: "😎", type: "emoji" }, max_lines: 1, text: "Đẹp trai có gì sai", text_color: "#000000E6", type: "static_content" } },
                    { overlay_id: "caption:dep_khong_ly_do", source: "remote", caption: { background: { colors: ["#E5B7CD", "#F0D0DC", "#DCCCF0"] }, icon: { data: "🪞", type: "emoji" }, max_lines: 1, text: "đẹp không cần lý do", text_color: "#67455C", type: "static_content" } },
                    { overlay_id: "caption:cha_nay_tu_luyen_ghe", source: "remote", caption: { background: { colors: ["#FFDEE9", "#B5FFFC", "#FAD0C4", "#FFD1FF"] }, icon: { data: "🪞", type: "emoji" }, max_lines: 1, text: "Cha này tự luyến ghê", text_color: "#000000E6", type: "static_content" } },
                    { overlay_id: "caption:phu_tinh_khong_phu_ban", source: "remote", caption: { background: { colors: ["#8E2DE2", "#4A00E0"] }, icon: { data: "🕶️", type: "emoji" }, max_lines: 1, text: "Phụ tình không phụ bản", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:main_character", source: "remote", caption: { background: { colors: ["#D6B8E8", "#E8CDEB", "#F3D2D9"] }, icon: { type: "sf_symbol", data: "movieclapper.fill", color: "#5A4366" }, max_lines: 1, text: "main character của cuộc đời mình", text_color: "#5A4366", type: "static_content" } },
                    { overlay_id: "caption:vibe_khong_phai_ai", source: "remote", caption: { background: { colors: ["#80D8FF", "#A0F0E0", "#D9FFF5"] }, icon: { data: "🪩", type: "emoji" }, max_lines: 1, text: "vibe này ko phải ai cũng có", text_color: "#174C58", type: "static_content" } },
                    { overlay_id: "caption:khi_chat", source: "remote", caption: { background: { colors: ["#FFB36B", "#FFD49B", "#FFF0C2"] }, icon: { data: "😎", type: "emoji" }, max_lines: 1, text: "không hoàn hảo nhưng có khí chất", text_color: "#713D20", type: "static_content" } },
                    { overlay_id: "caption:sieu_cap_ba_khi", source: "remote", caption: { background: { colors: ["#EC407A", "#F44336"] }, icon: { data: "🐉", type: "emoji" }, max_lines: 1, text: "siêu cấp bá khí", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:ba_khi", source: "remote", caption: { background: { colors: ["#8EACCD", "#B5C8DE", "#D7C7E6"] }, icon: { data: "😎", type: "emoji" }, max_lines: 1, text: "bá khí ngang ngược", text_color: "#35475D", type: "static_content" } },
                    { overlay_id: "caption:du_ba_khi_chua", source: "remote", caption: { background: { colors: ["#CBB4DE", "#DFCBEA", "#F2E3F7"] }, icon: { data: "👑", type: "emoji" }, max_lines: 1, text: "Đủ bá khí chưa?", text_color: "#4C385C", type: "static_content" } },
                    { overlay_id: "caption:oach_xa_lach", source: "remote", caption: { background: { colors: ["#11998E", "#38EF7D"] }, icon: { data: "🥬", type: "emoji" }, max_lines: 1, text: "oách xà lách", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:cung_cung_di", source: "remote", caption: { background: { colors: ["#FF7043", "#FF8A50", "#FFCA70"] }, icon: { data: "🚀", type: "emoji" }, max_lines: 1, text: "Cũng cứng đi", text_color: "#592313", type: "static_content" } },
                    { overlay_id: "caption:ra_duong_ne_moi_anh", source: "remote", caption: { background: { colors: ["#BCC5D6", "#D7DEEA", "#EDE8F5"] }, icon: { data: "🕶️", type: "emoji" }, max_lines: 1, text: "Ra đường nể mỗi anh", text_color: "#384358", type: "static_content" } },
                    { overlay_id: "caption:nhin_la_biet_uy_tin", source: "remote", caption: { background: { colors: ["#2980B9", "#2C3E50"] }, icon: { data: "👌", type: "emoji" }, max_lines: 1, text: "Nhìn là biết uy tín", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:flex_den_hoi_tho_cuoi", source: "remote", caption: { background: { colors: ["#00BFA5", "#64E8C8", "#C4FFF0"] }, icon: { data: "💎", type: "emoji" }, max_lines: 1, text: "Flex đến hơi thở cuối", text_color: "#064D43", type: "static_content" } },
                    { overlay_id: "caption:tui_khong_hon_thua", source: "remote", caption: { background: { colors: ["#8E2430", "#C0394B", "#F08A8E"] }, icon: { data: "😎", type: "emoji" }, max_lines: 1, text: "tui không hơn thua, tui hơn hẳn", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:hon_hom_qua", source: "remote", caption: { background: { colors: ["#B9D7D0", "#D6E6D7", "#E8DFC6"] }, icon: { data: "🫶", type: "emoji" }, max_lines: 1, text: "tui không hơn ai, tui hơn hôm qua", text_color: "#3F554E", type: "static_content" } },
                    { overlay_id: "caption:khong_phai_gu", source: "remote", caption: { background: { colors: ["#FF6F91", "#FF9A9E", "#FFD1BA"] }, icon: { data: "💅", type: "emoji" }, max_lines: 1, text: "không phải gu của tất cả, may quá", text_color: "#70243D", type: "static_content" } },
                    { overlay_id: "caption:quan_trong_lam", source: "remote", caption: { background: { colors: ["#7566D9", "#9B8AFB", "#D2C8FF"] }, icon: { data: "💅", type: "emoji" }, max_lines: 1, text: "ủa tưởng mình quan trọng lắm?", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:cai_net_ky", source: "remote", caption: { background: { colors: ["#B7D96C", "#D9ED9A", "#F1F7C8"] }, icon: { data: "😒", type: "emoji" }, max_lines: 1, text: "cái nết kỳ ghê", text_color: "#35451B", type: "static_content" } },
                    { overlay_id: "caption:ghet_dua_kia_ghe", source: "remote", caption: { background: { colors: ["#52647A", "#7D91A8", "#BBC9D8"] }, icon: { data: "😒", type: "emoji" }, max_lines: 1, text: "ghét đứa kia ghê 😒", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:khong_ghet_khong_ua", source: "remote", caption: { background: { colors: ["#FFAB40", "#FFD180", "#FFF0C2"] }, icon: { data: "😒", type: "emoji" }, max_lines: 1, text: "không ghét, chỉ không ưa", text_color: "#633B12", type: "static_content" } },
                    { overlay_id: "caption:toi_song_the_day", source: "remote", caption: { background: { colors: ["#202124", "#525866", "#AAB2C0"] }, icon: { data: "😎", type: "emoji" }, max_lines: 1, text: "Tôi sống thế đấy", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:che_manh", source: "remote", caption: { background: { colors: ["#FF4E50", "#F9D423"] }, icon: { data: "👎", type: "emoji" }, max_lines: 1, text: "Chê mạnh", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:chua_du_wow", source: "remote", caption: { background: { colors: ["#FFD1DC", "#FFB7C5", "#FFE4E1"] }, icon: { data: "🎀", type: "emoji" }, max_lines: 1, text: "Chưa đủ wow", text_color: "#6E4254", type: "static_content" } },
                    { overlay_id: "caption:roi_let_luon", source: "remote", caption: { background: { colors: ["#FF9A9E", "#FECFEF", "#FBC2EB", "#A6C1EE"] }, icon: { data: "💅", type: "emoji" }, max_lines: 1, text: "rồi lét luôn", text_color: "#000000E6", type: "static_content" } },
                    { overlay_id: "caption:roi_gay_luon", source: "remote", caption: { background: { colors: ["#FF6EC7", "#7873F5", "#4ADEDE", "#FFE66D"] }, icon: { data: "🌈", type: "emoji" }, max_lines: 1, text: "rồi gay luôn", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:dang_truc_tiep", source: "remote", caption: { background: { colors: ["#0000001A", "#0000001A"], material_blur: "regular" }, icon: { data: "circle.fill", type: "sf_symbol", color: "#FF3B5C" }, max_lines: 1, text: "ĐANG TRỰC TIẾP", text_color: "#FFFFFF", type: "static_content" } },                
                ]
            },
            {
                section: "🎨 Meme & Hài hước 🤡",
                items: [
                    { overlay_id: "caption:cuoi_vcl_m_oi", source: "remote", caption: { background: { colors: ["#F7971E", "#FFD200", "#FFEE58"] }, icon: { data: "😂", type: "emoji" }, max_lines: 1, text: "Cười vcl m oi", text_color: "#000000E6", type: "static_content" } },
                    { overlay_id: "caption:cuoi_xiu", source: "remote", caption: { background: { colors: ["#FFEB3B", "#FF9800"] }, icon: { data: "😎", type: "emoji" }, max_lines: 1, text: "Cười xỉu", text_color: "#000000E6", type: "static_content" } },
                    { overlay_id: "caption:luon_vui_tuoi", source: "remote", caption: { background: { colors: ["#00F2FE", "#4FACFE"] }, icon: { data: "🤡", type: "emoji" }, max_lines: 1, text: "Luôn vui tươi", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:nau_xoi", source: "remote", caption: { background: { colors: ["#B8E04A", "#D9F477", "#F5FFB8"] }, icon: { data: "🙀", type: "emoji" }, max_lines: 1, text: "Nấu xói", text_color: "#394713", type: "static_content" } },
                    { overlay_id: "caption:con_vien_la_lan", source: "remote", caption: { background: { colors: ["#A8C3A0", "#DCE5D1"] }, icon: { data: "🍂", type: "emoji" }, max_lines: 1, text: "côn viên lá làn", text_color: "#344536", type: "static_content" } },
                    { overlay_id: "caption:gian_dang_iu_hong", source: "remote", caption: { background: { colors: ["#A8E6CF", "#D4F1BE", "#FFF1B6"] }, icon: { data: "🪳", type: "emoji" }, max_lines: 1, text: "Gián đáng iu hong", text_color: "#315847", type: "static_content" } },
                    { overlay_id: "caption:am_cha_hui", source: "remote", caption: { background: { colors: ["#F1C0D2", "#F5D9E1", "#E7D1F2"] }, icon: { data: "🎀", type: "emoji" }, max_lines: 1, text: "ăm chã húi, bà chã hơm", text_color: "#70475C", type: "static_content" } },
                    { overlay_id: "caption:hong_drama", source: "remote", caption: { background: { colors: ["#8A2387", "#E94057", "#F27121"] }, icon: { data: "🍿", type: "emoji" }, max_lines: 1, text: "Hóng drama", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:ke_chuyen_nghe_choi", source: "remote", caption: { background: { colors: ["#8A2387", "#E94057"] }, icon: { data: "🍿", type: "emoji" }, max_lines: 1, text: "Kể chuyện nghe chơi", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:drama_ai_hong", source: "remote", caption: { background: { colors: ["#F0C4A8", "#F3D8B8", "#D8C6E5"] }, icon: { data: "🍿", type: "emoji" }, max_lines: 1, text: "thân ai nấy lo, drama ai nấy hóng", text_color: "#624736", type: "static_content" } },
                    { overlay_id: "caption:check_var", source: "remote", caption: { background: { colors: ["#11998E", "#38EF7D"] }, icon: { data: "📺", type: "emoji" }, max_lines: 1, text: "Check VAR liền", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:co_bien_co_bien", source: "remote", caption: { background: { colors: ["#FF512F", "#F09819", "#FFD200"] }, icon: { type: "sf_symbol", data: "light.beacon.max.fill", color: "#FFFFFFE6" }, max_lines: 1, text: "Có biến có biến", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:so_ho_la_bao", source: "remote", caption: { background: { colors: ["#F5B8A9", "#F6D0B2", "#E8BFCB"] }, icon: { data: "🚨", type: "emoji" }, max_lines: 1, text: "sơ hở là báo", text_color: "#713F40", type: "static_content" } },
                    { overlay_id: "caption:bot_bao", source: "remote", caption: { background: { colors: ["#7AA6C2", "#B0C9D9", "#DCE8EF"] }, icon: { data: "🚨", type: "emoji" }, max_lines: 1, text: "bớt báo giùm cái", text_color: "#29485D", type: "static_content" } },
                    { overlay_id: "caption:ai_so_thi_di_ve", source: "remote", caption: { background: { colors: ["#B71C1C", "#FF5722"] }, icon: { data: "🏃", type: "emoji" }, max_lines: 1, text: "ai sợ thì đi về", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:chay_ngay_di", source: "remote", caption: { background: { colors: ["#D31027", "#EA384D"] }, icon: { data: "🏃💨", type: "emoji" }, max_lines: 1, text: "Chạy ngay đi", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:len_chua_khong_biet_lay_ai", source: "remote", caption: { background: { colors: ["#D7CCC8", "#EFEBE9", "#F5F5F0"] }, icon: { data: "🙏🥺", type: "emoji" }, max_lines: 1, text: "lên chùa không biết lạy ai", text_color: "#5D4037", type: "static_content" } },
                    { overlay_id: "caption:dam_nhau_khong", source: "remote", caption: { background: { colors: ["#E53935", "#FF7043"] }, icon: { data: "🥊", type: "emoji" }, max_lines: 1, text: "đấm nhau không", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:hao_han", source: "remote", caption: { background: { colors: ["#292E49", "#8E3B46", "#E09F3E"] }, icon: { data: "🗡️", type: "emoji" }, max_lines: 1, text: "Hảo hán", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:mong_ton_hoa_sen", source: "remote", caption: { background: { colors: ["#D8B4E2", "#F8BBD0"] }, icon: { data: "🪷", type: "emoji" }, max_lines: 1, text: "Mong tôn hoa sen thấy cảnh này", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:con_cai_nit", source: "remote", caption: { background: { colors: ["#D7CCC8", "#8D6E63"] }, icon: { data: "🧶", type: "emoji" }, max_lines: 1, text: "còn cái nịt", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:minh_la_lop", source: "remote", caption: { background: { colors: ["#263238", "#455A64"] }, icon: { data: "🛞", type: "emoji" }, max_lines: 1, text: "Mình là lốp", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:hay_ra_de_qua_a", source: "remote", caption: { background: { colors: ["#FFF59D", "#80DEEA"] }, icon: { data: "🥺", type: "emoji" }, max_lines: 1, text: "Hay ra dẻ quá à!", text_color: "#000000E6", type: "static_content" } },
                    { overlay_id: "caption:mac_co_qua_hai_oi", source: "remote", caption: { background: { colors: ["#FFB74D", "#F8BBD0"] }, icon: { data: "😭", type: "emoji" }, max_lines: 1, text: "Mắc cỡ quá hai ơi", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:than_chua_ma_don", source: "remote", caption: { background: { colors: ["#607D8B", "#37474F"] }, icon: { data: "😔", type: "emoji" }, max_lines: 1, text: "Thân chưa mà dỡn", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:ai_muon", source: "remote", caption: { background: { colors: ["#FF6B35", "#FF9F1C", "#FFE0A3"] }, icon: { data: "🤨", type: "emoji" }, max_lines: 1, text: "ủa rồi ai mượn?", text_color: "#6B2814", type: "static_content" } },
                    { overlay_id: "caption:co_ra_dai_khong", source: "remote", caption: { background: { colors: ["#FF4D6D", "#FF8E72", "#FFD6A5"] }, icon: { data: "😭", type: "emoji" }, max_lines: 1, text: "có ra dại không", text_color: "#6B1833", type: "static_content" } },
                    { overlay_id: "caption:he_dieu_hanh_la", source: "remote", caption: { background: { colors: ["#287271", "#57A99A", "#B5E5D5"] }, icon: { data: "🤨", type: "emoji" }, max_lines: 1, text: "bạn mình nhưng hệ điều hành lạ", text_color: "#153F3D", type: "static_content" } },
                    { overlay_id: "caption:ai_cung_khac", source: "remote", caption: { background: { colors: ["#343A40", "#59636E", "#AAB4BE"] }, icon: { data: "🤡", type: "emoji" }, max_lines: 1, text: "ai rồi cũng khác, riêng bạn thì lạ", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:tuong_tuong", source: "remote", caption: { background: { colors: ["#3977D5", "#78A9F5", "#D0E4FF"] }, icon: { data: "🤡", type: "emoji" }, max_lines: 1, text: "tưởng gì, hóa ra tưởng tượng", text_color: "#173767", type: "static_content" } },
                    { overlay_id: "caption:be_hong_sai", source: "remote", caption: { background: { colors: ["#F4A7C3", "#FFD1DC", "#FFF0F3"] }, icon: { data: "😌", type: "emoji" }, max_lines: 1, text: "bé hông có sai, tại đời sai", text_color: "#802D50", type: "static_content" } },
                    { overlay_id: "caption:khong_vua_long", source: "remote", caption: { background: { colors: ["#D5A64B", "#E8C979", "#FFF0BF"] }, icon: { data: "😌", type: "emoji" }, max_lines: 1, text: "sống sao cho vừa lòng thiên hạ? thôi khỏi", text_color: "#594015", type: "static_content" } },
                    { overlay_id: "caption:boc_trung_sit_rit", source: "remote", caption: { background: { colors: ["#9C27B0", "#7B1FA2"] }, icon: { data: "🎁", type: "emoji" }, max_lines: 1, text: "Bóc trúng sít rịt", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:hen_lam_moi_xui_duoc_vay_a", source: "remote", caption: { background: { colors: ["#00BCD4", "#0097A7"] }, icon: { data: "😅", type: "emoji" }, max_lines: 1, text: "Hên lắm mới xui được vậy á", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:giam_suc_manh_con_tuong", source: "remote", caption: { background: { colors: ["#4CAF50", "#00BCD4"] }, icon: { data: "🎮", type: "emoji" }, max_lines: 1, text: "Giảm sức mạnh con tướng", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:phu_huynh_dung_xem", source: "remote", caption: { background: { colors: ["#FF0844", "#FFB199"] }, icon: { data: "🙈", type: "emoji" }, max_lines: 1, text: "Phụ huynh đừng xem", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:khong_van_de_gi_luon", source: "remote", caption: { background: { colors: ["#087E8B", "#39B8A5", "#B8F2E6"] }, icon: { data: "👌", type: "emoji" }, max_lines: 1, text: "Không vấn đề gì luôn", text_color: "#103F43", type: "static_content" } },
                    { overlay_id: "caption:bung_no", source: "remote", caption: { background: { colors: ["#FF6B6B", "#FF8E53", "#FFD166"] }, icon: { data: "💥", type: "emoji" }, max_lines: 1, text: "Bùng nổ", text_color: "#702B16", type: "static_content" } },
                    { overlay_id: "caption:xin_vinh_biet_cu", source: "remote", caption: { background: { colors: ["#232526", "#414345"] }, icon: { data: "🕯️", type: "emoji" }, max_lines: 1, text: "Xin vĩnh biệt cụ", text_color: "#FFFFFFE6", type: "static_content" } }
                ]
            },
            {
                section: "🎨 Bất ổn & Hết cứu 🫠",
                items: [
                    { overlay_id: "caption:bat_on_that_su", source: "remote", caption: { background: { colors: ["#636363", "#A2AB58"] }, icon: { data: "🫠", type: "emoji" }, max_lines: 1, text: "Bất ổn thật sự", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:nay_la_het_cuu", source: "remote", caption: { background: { colors: ["#607D8B", "#455A64"] }, icon: { type: "sf_symbol", data: "bolt.badge.xmark", color: "#FFFFFFE6" }, max_lines: 1, text: "Này là hết cứu", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:het_cuu_thiet", source: "remote", caption: { background: { colors: ["#B8C9E8", "#D5D5F0", "#E9CDE0"] }, icon: { data: "🫠", type: "emoji" }, max_lines: 1, text: "hết cứu thiệt chứ", text_color: "#454660", type: "static_content" } },
                    { overlay_id: "caption:toi_cong_chuyen", source: "remote", caption: { background: { colors: ["#F2B5A7", "#F6D1B5", "#E9C2D5"] }, icon: { data: "💀", type: "emoji" }, max_lines: 1, text: "tới công chuyện nữa rồi", text_color: "#634044", type: "static_content" } },
                    { overlay_id: "caption:toang_that_roi", source: "remote", caption: { background: { colors: ["#F44336", "#B71C1C"] }, icon: { data: "🐉", type: "emoji" }, max_lines: 1, text: "Toang thật rồi", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:toi_roi_toi_roi", source: "remote", caption: { background: { colors: ["#F7253E", "#FF6B35", "#FFC857"] }, icon: { data: "❗", type: "emoji" }, max_lines: 1, text: "Tới rồi tới rồi", text_color: "#58151B", type: "static_content" } },
                    { overlay_id: "caption:goi_xong_lun", source: "remote", caption: { background: { colors: ["#F3B6AF", "#F6D2C2", "#EAC8D9"] }, icon: { data: "😭", type: "emoji" }, max_lines: 1, text: "gòi xong lun á", text_color: "#6A4549", type: "static_content" } },
                    { overlay_id: "caption:xiu_ngang", source: "remote", caption: { background: { colors: ["#C0B7E5", "#D8D0F0", "#EACDE2"] }, icon: { data: "💀", type: "emoji" }, max_lines: 1, text: "xĩu ngang xĩu dọc", text_color: "#504567", type: "static_content" } },
                    { overlay_id: "caption:guc_nga", source: "remote", caption: { background: { colors: ["#3A1C71", "#D76D77"] }, icon: { data: "📉", type: "emoji" }, max_lines: 1, text: "Gục ngã", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:bat_luc", source: "remote", caption: { background: { colors: ["#2C3E50", "#3498DB"] }, icon: { data: "🏳️", type: "emoji" }, max_lines: 1, text: "Bất lực", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:rot_nuoc_mat", source: "remote", caption: { background: { colors: ["#1CB5E0", "#000046"] }, icon: { data: "😭", type: "emoji" }, max_lines: 1, text: "Rớt nước mắt", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:tien_dinh", source: "remote", caption: { background: { colors: ["#FF9A8B", "#FF6A88"] }, icon: { data: "🌪️", type: "emoji" }, max_lines: 1, text: "Tiền đình", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:nao_bao_tri", source: "remote", caption: { background: { colors: ["#B8E0D2", "#D8EAD8", "#C9D9F0"] }, icon: { data: "🧠", type: "emoji" }, max_lines: 1, text: "não đang bảo trì", text_color: "#35564F", type: "static_content" } },
                    { overlay_id: "caption:overthinking_vai_chuong", source: "remote", caption: { background: { colors: ["#2C3E50", "#4CA1AF"] }, icon: { data: "🤯", type: "emoji" }, max_lines: 1, text: "Overthinking vai chưởng", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:tram_cam_nhe", source: "remote", caption: { background: { colors: ["#1F1C2C", "#928DAB"] }, icon: { data: "🫠", type: "emoji" }, max_lines: 1, text: "Trầm cảm nhẹ", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:khong_cam_xuc", source: "remote", caption: { background: { colors: ["#434343", "#000000"] }, icon: { data: "🗿", type: "emoji" }, max_lines: 1, text: "Không cảm xúc", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:mieng_cuoi_long_khong", source: "remote", caption: { background: { colors: ["#526A82", "#8CA6B8", "#D5E3E8"] }, icon: { data: "🙂", type: "emoji" }, max_lines: 1, text: "miệng cười nhưng lòng thì không", text_color: "#233746", type: "static_content" } },
                    { overlay_id: "caption:hom_nay_toi_buon", source: "remote", caption: { background: { colors: ["#141E30", "#243B55"] }, icon: { data: "🥀", type: "emoji" }, max_lines: 1, text: "hôm nay tôi buồn", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:dem_nay_noi_buon", source: "remote", caption: { background: { colors: ["#283B66", "#526C9E", "#A9C1D9"] }, icon: { data: "🌙", type: "emoji" }, max_lines: 1, text: "đêm nay ai ôm nỗi buồn", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:em_on_ap_luc", source: "remote", caption: { background: { colors: ["#FFB26B", "#FFD08A", "#FFF0B5"] }, icon: { data: "🥲", type: "emoji" }, max_lines: 1, text: "em ổn, ổn áp lực", text_color: "#70401F", type: "static_content" } },
                    { overlay_id: "caption:mot_minh", source: "remote", caption: { background: { colors: ["#AEB8D1", "#C7C7DF", "#DED0E0"] }, icon: { data: "🫂", type: "emoji" }, max_lines: 1, text: "thôi thì mình lại một mình", text_color: "#45475F", type: "static_content" } },
                    { overlay_id: "caption:nan_nhan", source: "remote", caption: { background: { colors: ["#F3C7D9", "#F6D9D0", "#E5CFF0"] }, icon: { data: "🥹", type: "emoji" }, max_lines: 1, text: "tui là nạn nhân", text_color: "#70495D", type: "static_content" } },
                    { overlay_id: "caption:ai_cuu_tui", source: "remote", caption: { background: { colors: ["#F0B6B6", "#F5D0C3", "#E8C6DE"] }, icon: { data: "sos", type: "sf_symbol", color: "#6A4248"  }, max_lines: 1, text: "òi ai cứu tui", text_color: "#6A4248", type: "static_content" } },
                    { overlay_id: "caption:song_gio_phu_doi_trai", source: "remote", caption: { background: { colors: ["#3A1C71", "#D76D77"] }, icon: { data: "🌪️", type: "emoji" }, max_lines: 1, text: "Sóng gió phủ đời trai", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:thuong_nguoi_khong_thuong", source: "remote", caption: { background: { colors: ["#C8A6C4", "#D9B9D0", "#E7C8D6"] }, icon: { data: "💔", type: "emoji" }, max_lines: 1, text: "thương người không thương mình", text_color: "#5D3F59", type: "static_content" } },
                    { overlay_id: "caption:tu_da_tinh", source: "remote", caption: { background: { colors: ["#52658F", "#9A8FBF", "#F2B6B8"] }, icon: { data: "🫠", type: "emoji" }, max_lines: 1, text: "lại tự mình đa tình", text_color: "#373653", type: "static_content" } },
                    { overlay_id: "caption:khong_du_tot", source: "remote", caption: { background: { colors: ["#AFC6D8", "#C8D5E2", "#E0D1DE"] }, icon: { type: "sf_symbol", data: "cloud.sun.rain.fill", color: "#455467" }, max_lines: 1, text: "chắc tại mình không đủ tốt", text_color: "#455467", type: "static_content" } },
                    { overlay_id: "caption:hy_vong_that_vong", source: "remote", caption: { background: { colors: ["#8E354A", "#C45D69", "#F0B6A8"] }, icon: { data: "🥀", type: "emoji" }, max_lines: 1, text: "một chút hy vọng, một đống thất vọng", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:het_duyen_het_thuong", source: "remote", caption: { background: { colors: ["#334E68", "#627D98", "#BCCCDC"] }, icon: { data: "💭", type: "emoji" }, max_lines: 1, text: "hết duyên hay hết thương?", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:nguoi_vui_nho", source: "remote", caption: { background: { colors: ["#455A64", "#78909C", "#CFD8DC"] }, icon: { data: "🩶", type: "emoji" }, max_lines: 1, text: "người vui có nhớ người buồn không", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:da_xem_chua_rep", source: "remote", caption: { background: { colors: ["#2979FF", "#64B5F6", "#BBDEFB"] }, icon: { data: "📱", type: "emoji" }, max_lines: 1, text: "đã xem, chưa rep, đã đau", text_color: "#15345C", type: "static_content" } },
                    { overlay_id: "caption:dung_im_lang", source: "remote", caption: { background: { colors: ["#FF8FA3", "#FFB3C6", "#FFE0E9"] }, icon: { data: "🥺", type: "emoji" }, max_lines: 1, text: "đừng im lặng với em mà", text_color: "#812D49", type: "static_content" } },
                    { overlay_id: "caption:nho_thi_nho", source: "remote", caption: { background: { colors: ["#E5A642", "#F4CB78", "#FFF0C2"] }, icon: { data: "🙂", type: "emoji" }, max_lines: 1, text: "nhớ thì nhớ, quay lại thì thôi", text_color: "#633F13", type: "static_content" } },
                    { overlay_id: "caption:em_hong_doi", source: "remote", caption: { background: { colors: ["#65A30D", "#A3C957", "#E2F0B0"] }, icon: { data: "🥲", type: "emoji" }, max_lines: 1, text: "em hong có dỗi, em chỉ buồn", text_color: "#2F4712", type: "static_content" } },
                    { overlay_id: "caption:doi_roi", source: "remote", caption: { background: { colors: ["#FF5F6D", "#FFC371"] }, icon: { data: "😤", type: "emoji" }, max_lines: 1, text: "Dỗi rồi", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:dung_choc_be", source: "remote", caption: { background: { colors: ["#F1BDD0", "#F8DCE5", "#E8D1F2"] }, icon: { data: "🥺", type: "emoji" }, max_lines: 1, text: "thui mừ đừng có chọc bé", text_color: "#70475D", type: "static_content" } },
                    { overlay_id: "caption:dung_lam_be_quao", source: "remote", caption: { background: { colors: ["#FF8A5B", "#FFB36B", "#FFE3A3"] }, icon: { data: "😾", type: "emoji" }, max_lines: 1, text: "đừng có làm bé quạo", text_color: "#71351F", type: "static_content" } },
                    { overlay_id: "caption:xin_lui_duoc_chua", source: "remote", caption: { background: { colors: ["#F6D365", "#FDA085"] }, icon: { data: "🥺", type: "emoji" }, max_lines: 1, text: "Xin lũi được chưa", text_color: "#000000", type: "static_content" } },
                    { overlay_id: "caption:biet_roi_kho", source: "remote", caption: { background: { colors: ["#FF7A59", "#FFAD73", "#FFE0A3"] }, icon: { data: "🥲", type: "emoji" }, max_lines: 1, text: "bíc gòi khổ lém", text_color: "#71351F", type: "static_content" } },
                    { overlay_id: "caption:hong_be_oi", source: "remote", caption: { background: { colors: ["#58C9A5", "#A4E6C8", "#E0F7D9"] }, icon: { data: "🥹", type: "emoji" }, max_lines: 1, text: "hong bé ơi", text_color: "#205844", type: "static_content" } },
                    { overlay_id: "caption:khum_biet_nua", source: "remote", caption: { background: { colors: ["#5367C5", "#8F9FE8", "#D5D8FF"] }, icon: { data: "🫠", type: "emoji" }, max_lines: 1, text: "khum có bíc nữa", text_color: "#29346F", type: "static_content" } },
                    { overlay_id: "caption:cai_deo_ma", source: "remote", caption: { background: { colors: ["#FF6B6B", "#FF8E53", "#FFD166"] }, icon: { data: "🤬", type: "emoji" }, max_lines: 1, text: "cái đéo má ??", text_color: "#542323", type: "static_content" } },
                    { overlay_id: "caption:cai_gi_vay_troi", source: "remote", caption: { background: { colors: ["#FF512F", "#FF8C42", "#FFD166"] }, icon: { data: "❗", type: "emoji" }, max_lines: 1, text: "Cái gì vậy trời", text_color: "#672016", type: "static_content" } },
                    { overlay_id: "caption:khong_the_tin_noi", source: "remote", caption: { background: { colors: ["#3867FF", "#725CFF", "#B9A5FF"] }, icon: { data: "❓", type: "emoji" }, max_lines: 1, text: "Không thể tin nổi", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:vl_m_oi", source: "remote", caption: { background: { colors: ["#20212D", "#51566D", "#A8B4C9"] }, icon: { data: "😳", type: "emoji" }, max_lines: 1, text: "vl m ơi?", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:ua_alo", source: "remote", caption: { background: { colors: ["#FFB347", "#FFD166", "#FFF0A8"] }, icon: { data: "questionmark", type: "sf_symbol", color: "#654018" }, max_lines: 1, text: "Ủa alo", text_color: "#654018", type: "static_content" } },
                    { overlay_id: "caption:alo_gi_da", source: "remote", caption: { background: { colors: ["#00A896", "#55CDB5", "#B8F0D8"] }, icon: { data: "😭", type: "emoji" }, max_lines: 1, text: "Ủa alo, gì dạ?", text_color: "#104B45", type: "static_content" } },
                    { overlay_id: "caption:ho", source: "remote", caption: { background: { colors: ["#E63946", "#F07167", "#FFB4A2"] }, icon: { data: "🤨", type: "emoji" }, max_lines: 1, text: "hỏ?", text_color: "#681D2A", type: "static_content" } },
                    { overlay_id: "caption:lai_phai_lo", source: "remote", caption: { background: { colors: ["#70C1B3", "#B7E4A8", "#F9F7A8"] }, icon: { data: "🫠", type: "emoji" }, max_lines: 1, text: "lại phải lọ", text_color: "#294B42", type: "static_content" } },
                    { overlay_id: "caption:noi_chuyen_met", source: "remote", caption: { background: { colors: ["#6D597A", "#9A789D", "#D5B8D2"] }, icon: { data: "🫠", type: "emoji" }, max_lines: 1, text: "nói chuyện nghe mắc mệt", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:het_noi_noi", source: "remote", caption: { background: { colors: ["#52734D", "#86A873", "#D5E6A8"] }, icon: { data: "🙄", type: "emoji" }, max_lines: 1, text: "đúng là hết nói nổi", text_color: "#263D27", type: "static_content" } },
                    { overlay_id: "caption:chan_bo_may_di", source: "remote", caption: { background: { colors: ["#6A0572", "#AB1745", "#FF7B54"] }, icon: { data: "🙄", type: "emoji" }, max_lines: 1, text: "Chan bố mày đi", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:tuyet_doi_khong_nghe", source: "remote", caption: { background: { colors: ["#FF416C", "#FF4B2B"] }, icon: { data: "🙉", type: "emoji" }, max_lines: 1, text: "Tuyệt đối không nghe", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:khong_thay_khong_nghe", source: "remote", caption: { background: { colors: ["#C4D9CB", "#E5E6D0", "#F3D9C5"] }, icon: { data: "🙈", type: "emoji" }, max_lines: 1, text: "không biết, không thấy, không nghe", text_color: "#425348", type: "static_content" } },
                    { overlay_id: "caption:noi_it_lo", source: "remote", caption: { background: { colors: ["#145A64", "#398A8C", "#B8E0D2"] }, icon: { data: "🤫", type: "emoji" }, max_lines: 1, text: "nói ít thôi, lộ hết bây giờ", text_color: "#12383D", type: "static_content" } },
                    { overlay_id: "caption:nguoi_im_lang_gap_nguoi_hay_noi", source: "remote", caption: { background: { colors: ["#232526", "#414345", "#6C7A89", "#B0BEC5"] }, icon: { data: "🤐", type: "emoji" }, max_lines: 1, text: "Người im lặng gặp người hay nói", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:noi_het_bi_mat_thi_co_yeu_hong", source: "remote", caption: { background: { colors: ["#D8B4E2", "#EAC7D8", "#C4D7F2"] }, icon: { data: "🤫", type: "emoji" }, max_lines: 1, text: "Nói hết bí mật thì có yêu hong", text_color: "#55415F", type: "static_content" } }
                ]
            },
            {
                section: "🎨 Deadline & Tiền bạc 💸",
                items: [
                    { overlay_id: "caption:deadline_ruot", source: "remote", caption: { background: { colors: ["#ED213A", "#93291E"] }, icon: { data: "🔥", type: "emoji" }, max_lines: 1, text: "Deadline dí tụt quần", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:doi_tru_deadline", source: "remote", caption: { background: { colors: ["#F0D1A4", "#F5E2BD", "#D5D9EF"] }, icon: { data: "📚", type: "emoji" }, max_lines: 1, text: "đời cho gì nhận nấy, trừ deadline", text_color: "#5B4A35", type: "static_content" } },
                    { overlay_id: "caption:di_lam_vi_dam_me", source: "remote", caption: { background: { colors: ["#FDC830", "#F37335"] }, icon: { data: "🤡", type: "emoji" }, max_lines: 1, text: "Đi làm vì đam mê", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:ca_o_ran_doc", source: "remote", caption: { background: { colors: ["#0F2027", "#1B5E20", "#66BB6A"] }, icon: { data: "🐍", type: "emoji" }, max_lines: 1, text: "Cả ổ rắn độc", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:nghien_cuu_khoa_hoc", source: "remote", caption: { background: { colors: ["#0F2027", "#2C5364"] }, icon: { data: "☕", type: "emoji" }, max_lines: 1, text: "Cần nạp cafein gấp", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:tien_dau_ma_tieu", source: "remote", caption: { background: { colors: ["#11998E", "#38EF7D"] }, icon: { data: "💸", type: "emoji" }, max_lines: 1, text: "Tiền đâu mà tiêu", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:luc_nao_co_tien_thi_moi_di_a", source: "remote", caption: { background: { colors: ["#0F2027", "#203A43", "#2C5364"] }, icon: { data: "💸", type: "emoji" }, max_lines: 1, text: "Lúc nào có tiền thì mới đi á", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:doc_so_tai_khoan", source: "remote", caption: { background: { colors: ["#1E90FF", "#00D4FF"] }, icon: { data: "💳", type: "emoji" }, max_lines: 1, text: "đọc số tài khoản", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:co_tien_lam_phien_thien_ha", source: "remote", caption: { background: { colors: ["#BFA06A", "#E8D5AD", "#F6EBDD"] }, icon: { data: "💰", type: "emoji" }, max_lines: 1, text: "Có tiền làm phiền thiên hạ", text_color: "#493824", type: "static_content" } },
                    { overlay_id: "caption:co_tien_noi_tiep", source: "remote", caption: { background: { colors: ["#075E54", "#16A085", "#B7E4C7"] }, icon: { data: "💸", type: "emoji" }, max_lines: 1, text: "có tiền thì nói chuyện tiếp", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:doc_lap_tai_chinh", source: "remote", caption: { background: { colors: ["#B8C8B3", "#D9DFC5", "#EAD9B7"] }, icon: { data: "💰", type: "emoji" }, max_lines: 1, text: "độc lập tài chính, độc thân tình cảm", text_color: "#405340", type: "static_content" } },
                    { overlay_id: "caption:cu_tu_tu_khoai_se_nhu", source: "remote", caption: { background: { colors: ["#56AB2F", "#A8E063"] }, icon: { data: "🥔", type: "emoji" }, max_lines: 1, text: "Cứ từ từ khoai sẽ nhừ", text_color: "#000000E6", type: "static_content" } },
                    { overlay_id: "caption:kiem_tra_nhan_pham", source: "remote", caption: { background: { colors: ["#654EA3", "#EAAFC8"] }, icon: { data: "🎲", type: "emoji" }, max_lines: 1, text: "Kiểm tra nhân phẩm", text_color: "#FFFFFFE6", type: "static_content" } }
                ]
            },
            {
                section: "🎨 Daily & Đời sống ☕",
                items: [
                    { overlay_id: "caption:ngay_moi_vui_ve", source: "remote", caption: { background: { colors: ["#FFB703", "#FFD166", "#FFF0A8"] }, icon: { data: "☀️", type: "emoji" }, max_lines: 1, text: "Ngày mới vui vẻ", text_color: "#69420A", type: "static_content" } },
                    { overlay_id: "caption:coffee_time", source: "remote", caption: { background: { colors: ["#4E342E", "#8D6E63"] }, icon: { data: "☕", type: "emoji" }, max_lines: 1, text: "Coffee Time!", localized_text: { en: "Coffee Time!", vn: "Giờ uống cà phê!" }, text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:matcha_latte", source: "remote", caption: { background: { colors: ["#C8E6C9", "#A5D6A7", "#81C784"] }, icon: { data: "🍃", type: "emoji" }, max_lines: 1, text: "Matcha Latte 🍵", text_color: "#1B5E20E6", type: "static_content" } },
                    { overlay_id: "caption:mixue_time", source: "remote", caption: { background: { colors: ["#FFF9C4", "#F8BBD0"] }, icon: { data: "🍦", type: "emoji" }, max_lines: 1, text: "Mixue Time!", localized_text: { en: "Mixue Time!", vn: "Giờ Mixue!" }, text_color: "#000000E6", type: "static_content" } },
                    { overlay_id: "caption:tien_mua_tra_sua", source: "remote", caption: { background: { colors: ["#D7B77D", "#EAD6AA", "#F5E7CC"] }, icon: { data: "🧋", type: "emoji" }, max_lines: 1, text: "tiền không mua được tất cả, nhưng mua được trà sữa", text_color: "#5D472B", type: "static_content" } },
                    { overlay_id: "caption:an_com_chua", source: "remote", caption: { background: { colors: ["#FF9800", "#F57C00"] }, icon: { data: "🍽️", type: "emoji" }, max_lines: 1, text: "Ăn cơm chưa?", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:dinner_time", source: "remote", caption: { background: { colors: ["#FFCCBC", "#FF8A80"] }, icon: { data: "🍽️", type: "emoji" }, max_lines: 1, text: "Dinner Time!", localized_text: { en: "Dinner Time!", vn: "Giờ ăn tối!" }, text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:di_choi_khong", source: "remote", caption: { background: { colors: ["#E91E63", "#C2185B"] }, icon: { data: "✈️", type: "emoji" }, max_lines: 1, text: "Đi chơi không?", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:tuyet_voi_uong_nao", source: "remote", caption: { background: { colors: ["#F0C58E", "#F5D9A9", "#EBC6B8"] }, icon: { data: "🥂", type: "emoji" }, max_lines: 1, text: "tuyệt vời, uống nào!", text_color: "#65462D", type: "static_content" } },
                    { overlay_id: "caption:shopping_time", source: "remote", caption: { background: { colors: ["#B3E5FC", "#FFFFFF"] }, icon: { data: "🛍️", type: "emoji" }, max_lines: 1, text: "Shopping Time!", localized_text: { en: "Shopping Time!", vn: "Giờ mua sắm!" }, text_color: "#000000E6", type: "static_content" } },
                    { overlay_id: "caption:cinema_time", source: "remote", caption: { background: { colors: ["#1A237E", "#455A64"] }, icon: { data: "🎬", type: "emoji" }, max_lines: 1, text: "Cinema Time!", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:tuyet_doi_dien_anh", source: "remote", caption: { background: { colors: ["#455A64", "#263238"] }, icon: { data: "📷", type: "emoji" }, max_lines: 1, text: "Tuyệt đối điện ảnh", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:qua_la_dien_anh", source: "remote", caption: { background: { colors: ["#26A69A", "#00897B"] }, icon: { data: "📷", type: "emoji" }, max_lines: 1, text: "Quá là điện ảnh", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:locket_time", source: "remote", caption: { background: { colors: ["#ECEFF1", "#B3E5FC"] }, icon: { data: "📷", type: "emoji" }, max_lines: 1, text: "Locket Time!", text_color: "#000000E6", type: "static_content" } },
                    { overlay_id: "caption:chilling_time", source: "remote", caption: { background: { colors: ["#E1BEE7", "#F8BBD0"] }, icon: { data: "🌴", type: "emoji" }, max_lines: 1, text: "Chilling Time!", localized_text: { en: "Chilling Time!", vn: "Giờ thư giãn!" }, text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:graduation_day", source: "remote", caption: { background: { colors: ["#1A237E", "#283593"] }, icon: { data: "🎓", type: "emoji" }, max_lines: 1, text: "Happy Graduation Day!", localized_text: { en: "Happy Graduation Day!", vn: "Chúc mừng tốt nghiệp!" }, text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:bien_oiiii", source: "remote", caption: { background: { colors: ["#56CFE1", "#72EFDD", "#B8F3FF"] }, icon: { data: "🌊", type: "emoji" }, max_lines: 1, text: "Biển ơiiii", text_color: "#124559", type: "static_content" } },
                    { overlay_id: "caption:hoi_chieu_troi_mua", source: "remote", caption: { background: { image: { type: "image", data: "cloud_cover", source: "local" }, colors: ["#546E7A", "#263238"] }, icon: { data: "🌧️", type: "emoji" }, max_lines: 1, text: "Hồi chiều trời mưa...", text_color: "#FFFFFFE6", type: "static_content" } },                    
                    { overlay_id: "caption:rainy_day", source: "remote", caption: { background: { image: { type: "image", data: "cloud_cover", source: "local" }, colors: ["#6D4C41", "#8D6E63", "#BCAAA4"] }, icon: { data: "☕", type: "emoji" }, max_lines: 1, text: "Rainy Day ☕🌧️", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:cam_lanh", source: "remote", caption: { background: { colors: ["#2193B0", "#6DD5ED"] }, icon: { data: "🤧", type: "emoji" }, max_lines: 1, text: "Cảm lạnh", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:bau_troi_da_ly_huong", source: "remote", caption: { background: { colors: ["#B8A1D9", "#D8C6E8", "#A9B8E8"] }, icon: { type: "sf_symbol", data: "cloud.moon.fill", color: "#FFFFFF" }, max_lines: 1, text: "nhìn bầu trời màu dạ lý hương", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:night_vibes", source: "remote", caption: { background: { colors: ["#B993D6", "#8CA6DB", "#C9B1FF"] }, icon: { data: "🪐", type: "emoji" }, max_lines: 1, text: "Night Vibes 🌌", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:2am_thoughts", source: "remote", daily_start_hour: 1, daily_end_hour: 3, caption: { background: { colors: ["#0F2027", "#203A43", "#2C5364"] }, icon: { type: "sf_symbol", data: "cloud.bolt.fill", color: "#FFFFFFE6" }, max_lines: 1, text: "2:00 AM Thoughts 🌙", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:ngu_ngon", source: "remote", caption: { background: { colors: ["#3F51B5", "#1A237E"] }, icon: { type: "sf_symbol", data: "moon.zzz.fill", color: "#FFFFFFE6" }, max_lines: 1, text: "Ngủ ngon", text_color: "#FFFFFFE6", type: "static_content" } },
                    { overlay_id: "caption:sweet_dream", source: "remote", caption: { background: { colors: ["#A1C4FD", "#C2E9FB", "#E0F7FA"] }, icon: { data: "☁️", type: "emoji" }, max_lines: 1, text: "Sweet Dream 🧊", text_color: "#1A237EE6", type: "static_content" } },
                    { overlay_id: "caption:nhiem_vu_di_ngu", source: "remote", caption: { background: { colors: ["#172554", "#334EAC", "#91A7FF"] }, icon: { data: "🫡", type: "emoji" }, max_lines: 1, text: "nhiệm vụ hệ thống: đi ngủ", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:da_den_luc_tat_nguon", source: "remote", caption: { background: { colors: ["#283593", "#5C6BC0", "#B3C5FF"] }, icon: { data: "😴", type: "emoji" }, max_lines: 1, text: "đã đến lúc tắt nguồn", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:nao_nghi_lam_tay_van_online", source: "remote", caption: { background: { colors: ["#FF6B35", "#FF9F1C", "#FFE0A3"] }, icon: { data: "🤡", type: "emoji" }, max_lines: 1, text: "não nghỉ làm, tay vẫn online", text_color: "#672812", type: "static_content" } },
                    { overlay_id: "caption:buon_ngu_chua_chiu_ngu", source: "remote", caption: { background: { colors: ["#7B2CBF", "#B185DB", "#E0C3FC"] }, icon: { data: "🫠", type: "emoji" }, max_lines: 1, text: "buồn ngủ nhưng chưa chịu ngủ", text_color: "#39204F", type: "static_content" } },
                    { overlay_id: "caption:pin_nguoi_dung_con_1", source: "remote", caption: { background: { colors: ["#D62828", "#F77F00", "#FCBF49"] }, icon: { data: "🚨", type: "emoji" }, max_lines: 1, text: "cảnh báo: pin người dùng còn 1%", text_color: "#651515", type: "static_content" } },
                    { overlay_id: "caption:nhiem_vu_hom_nay_nam_im", source: "remote", caption: { background: { colors: ["#168AAD", "#52B69A", "#D9ED92"] }, icon: { data: "🛌", type: "emoji" }, max_lines: 1, text: "nhiệm vụ hôm nay: nằm im", text_color: "#17483F", type: "static_content" } },
                    { overlay_id: "caption:mai_tinh_nay_ngu", source: "remote", caption: { background: { colors: ["#343A40", "#6C757D", "#ADB5BD"] }, icon: { data: "💀", type: "emoji" }, max_lines: 1, text: "mai tính, nay ngủ", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:offline_de_hoi_sinh", source: "remote", caption: { background: { colors: ["#006D77", "#83C5BE", "#EDF6F9"] }, icon: { data: "💤", type: "emoji" }, max_lines: 1, text: "offline để hồi sinh", text_color: "#164E52", type: "static_content" } },
                ]
            },
            {
                section: "🎨 Chứng nhận của Locket",
                items: [
                    { overlay_id: "caption:locket_cuti", source: "remote", caption: { background: { colors: ["#35B5E8", "#19A1D8"] }, icon: { data: "checkmark.seal.fill", type: "sf_symbol" }, max_lines: 1, text: "Locket xác nhận bạn cutii", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:locket_xinh", source: "remote", caption: { background: { colors: ["#FFD45C", "#F5B91E"] }, icon: { data: "checkmark.seal.fill", type: "sf_symbol" }, max_lines: 1, text: "Locket xác nhận bạn xjnh gái", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:locket_dep", source: "remote", caption: { background: { colors: ["#258DEB", "#1672D4"] }, icon: { data: "checkmark.seal.fill", type: "sf_symbol" }, max_lines: 1, text: "Locket xác nhận bạn đẹp chai", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:locket_dangiu", source: "remote", caption: { background: { colors: ["#FF638B", "#F44772"] }, icon: { data: "checkmark.seal.fill", type: "sf_symbol" }, max_lines: 1, text: "Locket xác nhận bạn dangiu", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:gai_dep", source: "remote", caption: { background: { colors: ["#FF91AE", "#F8759B"] }, icon: { data: "checkmark.seal.fill", type: "sf_symbol" }, max_lines: 1, text: "Đã xác minh bạn là gái đẹp", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:trai_dep", source: "remote", caption: { background: { colors: ["#4A9FEF", "#267DD7"] }, icon: { data: "checkmark.seal.fill", type: "sf_symbol" }, max_lines: 1, text: "Đã xác minh bạn là trai đẹp", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:be_ngoan", source: "remote", caption: { background: { colors: ["#E9B9C5", "#D9A4B3"] }, icon: { data: "checkmark.seal.fill", type: "sf_symbol" }, max_lines: 1, text: "Đã xác nhận bạn là bé ngoan", text_color: "#FFFFFF", type: "static_content" } },
                    { overlay_id: "caption:tuyen_duong", source: "remote", caption: { background: { colors: ["#D94A77", "#B82D59"] }, icon: { data: "checkmark.seal.fill", type: "sf_symbol" }, max_lines: 1, text: "Locket tuyên dương bạn cute", text_color: "#FFFFFF", type: "static_content" } },
                ]
            },
        ])
    });

    Object.assign(obj.entries, {
        birthday_feature_config: "{\"profile_menu\":true,\"prompt_interval\":1209600,\"show_frame\":true}",
        calendar_friend_birthdays: "{\"fetching\":true,\"calendar_display\":true,\"feature_popup\":true,\"settings_visibility_toggle_enabled\":true,\"fetch_ttl_seconds\":86400}",
        time_travel_rewind_v2_enabled: "true",
        time_travel_rewind_v2_share_templates: "{\"templates\":[\"rounded_square\",\"grid_collage\",\"cutout_collage\",\"rounded_square_bold\",\"wall_calendar\"],\"random_order\":false}",
        widget_rewind_event: "{\"uid\":\"rewind_monthly_september_2026\",\"override_monthly_schedule\":\"2026-09\",\"start_at\":\"2026-09-30T08:00:00\",\"end_at\":\"2026-10-01T12:00:00\",\"prefetch_moments\":false,\"playback_config\":{\"title\":\"September Rewind\",\"sticker_text\":\"Locket Rewind\",\"absolute_start_date\":\"2026-09-01T00:00:00Z\",\"absolute_end_date\":\"2026-09-29T23:00:00Z\",\"prompt_save\":true,\"prompt_share_options\":false,\"outro\":false,\"countdown\":true,\"campaign\":\"rewind_monthly_september_2026\"},\"widget_config\":{\"title\":\"September Rewind\"}}",
        rollcall_profile_memories_enabled: "true",
        rollcall_profile_memories_config: "{\"share_previews\":true,\"reactions\":true,\"current_week_placeholder\":true}",
        memory_notification_display_config: "{\"calendar_presentation_mode\":\"full\",\"badge_expiration_seconds\":172800,\"pending_memory_badge\":true}",
        rollcall_enabled: "true",
        rollcall_profile_button: "true",
        locket_yearbook_story_sharing_encouraged: "true",
        calendar_rewind_enabled: "true",
        rollcall_profile_memories_enabled: "true",
        rollcall_memories_streaks_enabled: "true"
    });

    Object.assign(obj.entries, {
        streak_reminders: "true",
        catch_up_show_nav_bar: "true",
        pad_server_friend_suggestions: "true",
        widget_last_sent_indicator: "true",
        widget_stale_state_enabled: "true",
        share_history_prompt_enabled: "true",
        show_no_friends_bottom_sheet: "true",
        share_history_config: JSON.stringify({ prompt_enabled: true, fetching_enabled: true })
    });

    // ===== Bật: Photobooth + Hẹn giờ chụp + Trả lời bằng ảnh =====
    Object.assign(obj.entries, {
        photobooth: "true",
        photobooth_enabled: "true",
        photo_booth_enabled: "true",
        photobooth_camera_enabled: "true",
        photobooth_strip_enabled: "true",
        photobooth_button_enabled: "true",
        photobooth_icon_enabled: "true",
        grid_capture_enabled: "true",
        multishot_enabled: "true",
        multi_shot_enabled: "true",
        camera_mode_options: JSON.stringify(["normal", "dual", "photobooth", "video"]),
        camera_modes_list: JSON.stringify(["normal", "dual", "photobooth", "video"]),
        timer_enabled: "true",
        camera_timer: "true",
        camera_timer_enabled: "true",
        self_timer_enabled: "true",
        camera_self_timer_enabled: "true",
        photo_timer_enabled: "true",
        capture_timer_enabled: "true",
        countdown_timer: "true",
        countdown_timer_enabled: "true",
        countdown_enabled: "true",
        camera_countdown_options: JSON.stringify([3, 5, 10]),
        reply_moment_photo_enabled: "true",
        photo_reply_enabled: "true",
        moment_photo_reply_enabled: "true",
        history_camera_reply_enabled: "true"
    });

    // Gộp thêm vào feature_gates và camera (giữ nguyên các giá trị cũ)
    try {
        var gates = JSON.parse(obj.entries.feature_gates || "{}");
        ["photobooth", "photo_booth", "photobooth_mode", "photobooth_camera", "photobooth_strip",
         "photobooth_button", "photobooth_icon", "grid_capture", "camera_mode", "camera_modes",
         "camera_mode_button", "camera_timer", "countdown_timer", "timer", "countdown", "self_timer",
         "reply_moment_photo", "direct_message_camera_reply", "photo_reply", "moment_photo_reply",
         "reply_moment_with_photo", "history_photo_reply"].forEach(function (k) { gates[k] = "enabled"; });
        obj.entries.feature_gates = JSON.stringify(gates);
    } catch (e) {}
    try {
        var cam = JSON.parse(obj.entries.camera || "{}");
        cam.timer = true; cam.self_timer = true; cam.countdown_timer = true;
        obj.entries.camera = JSON.stringify(cam);
    } catch (e) {}


    // ===== Giao diện camera mới: viewfinder + hẹn giờ + photobooth (theo RemoteConfig c9d7d0aa) =====
    Object.assign(obj.entries, {
        ai_looks: "true",
        ai_looks_enabled: "true",
        camera_controls: "true",
        camera_controls_redesign: "true",
        camera_looks_enabled: "true",
        camera_lut: "true",
        camera_lut_enabled: "true",
        camera_luts: "true",
        camera_luts_enabled: "true",
        camera_mode: "true",
        camera_mode_button: "true",
        camera_mode_button_enabled: "true",
        camera_mode_enabled: "true",
        camera_mode_picker: "true",
        camera_mode_picker_enabled: "true",
        camera_mode_selector: "true",
        camera_mode_selector_enabled: "true",
        camera_modes: "true",
        camera_modes_enabled: "true",
        camera_presets_enabled: "true",
        camera_ultra_wide_enabled: "true",
        camera_viewfinder_controls: "true",
        camera_viewfinder_controls_enabled: "true",
        camera_volume_button_enabled: "true",
        camera_zoom_controls_enabled: "true",
        camera_zoom_enabled: "true",
        layout_picker_enabled: "true",
        locket_looks: "true",
        locket_looks_enabled: "true",
        looks: "true",
        looks_enabled: "true",
        viewfinder_controls: "true",
        viewfinder_controls_enabled: "true",
        viewfinder_redesign: "true",
        viewfinder_redesign_enabled: "true",
        zoom_controls: "true",
        zoom_controls_enabled: "true",
        zoom_selector_enabled: "true"
    });
    try {
        var g = JSON.parse(obj.entries.feature_gates || "{}");
        var go = JSON.parse(obj.entries.feature_gates_override || "{}");
        ["ai_looks", "aspect_ratio", "aspect_ratio_picker", "beauty_filter", "beauty_filters", "camera_color_filter", "camera_color_filters", "camera_controls", "camera_controls_redesign", "camera_controls_v2", "camera_filter", "camera_filter_palette", "camera_filter_sheet", "camera_filters", "camera_looks", "camera_lut", "camera_luts", "camera_mode", "camera_mode_button", "camera_mode_picker", "camera_mode_selector", "camera_mode_toggle", "camera_modes", "camera_modes_picker", "camera_presets", "camera_style_filter", "camera_style_filters", "camera_timer", "camera_ultra_wide", "camera_viewfinder_controls", "camera_zoom", "countdown", "countdown_timer", "custom_looks", "direct_message_camera_reply", "face_filter", "face_filters", "grid_capture", "history_activity_reply", "history_photo_reply", "layout_picker", "locket_looks", "looks", "moment_photo_reply", "overlay_navigator", "overlay_navigator_enabled", "overlay_picker", "overlay_picker_enabled", "overlays", "photo_booth", "photo_reply", "photobooth", "photobooth_button", "photobooth_camera", "photobooth_icon", "photobooth_mode", "photobooth_strip", "presets", "reply_moment_photo", "reply_moment_with_photo", "self_timer", "style_filter", "style_filters", "timer", "viewfinder_controls", "viewfinder_redesign", "zoom", "zoom_controls", "zoom_selector"].forEach(function (k) { g[k] = "enabled"; go[k] = "enabled"; });
        obj.entries.feature_gates = JSON.stringify(g);
        obj.entries.feature_gates_override = JSON.stringify(go);
    } catch (e) {}
    try {
        var cam = JSON.parse(obj.entries.camera || "{}");
        var add = {"ultra_wide": true, "ultraWide": true, "telephoto": true, "lanczos": true, "srgb": true, "flash_button": true, "flashButton": true, "volume_button": true, "volumeButton": true, "filters": true, "looks": true, "camera_filter": true, "microphone": true, "microphone_button": true, "microphoneButton": true, "camera_microphone": true, "cameraMicrophone": true, "camera_microphone_enabled": true, "cameraMicrophoneEnabled": true, "video_sound": true, "videoSound": true, "sound": true, "audio": true, "audio_enabled": true, "sound_enabled": true, "record_audio": true, "timer": true, "self_timer": true, "countdown_timer": true};
        Object.keys(add).forEach(function (k) { if (!(k in cam)) cam[k] = add[k]; });
        obj.entries.camera = JSON.stringify(cam);
    } catch (e) {}

    // ===== Chọn kiểu máy ảnh (Digicam / Film / Instant...) + bộ lọc kiểu (theo RemoteConfig c9d7d0aa) =====
    Object.assign(obj.entries, {
        camera_styles_enabled: "true",
        camera_style_filters: "true",
        style_filters: "true",
        style_filters_enabled: "true",
        camera_theme_enabled: "true",
        gold_camera_themes: "true",
        camera_themes: "[{\"uid\": \"gold\", \"title\": \"Gold\", \"background\": \"#1C1A17\", \"foreground\": \"#FFFFFF\", \"accent\": \"#E5C158\"}, {\"uid\": \"hotToGo\", \"title\": \"Hot To Go\", \"background\": \"#2A0B12\", \"foreground\": \"#FFFFFF\", \"accent\": \"#FF4D4D\"}, {\"uid\": \"sunrise\", \"title\": \"Sunrise\", \"background\": \"#2A120A\", \"foreground\": \"#FFFFFF\", \"accent\": \"#FF9E2C\"}, {\"uid\": \"jewelry\", \"title\": \"Jewelry\", \"background\": \"#241A08\", \"foreground\": \"#FFFFFF\", \"accent\": \"#FFB800\"}, {\"uid\": \"mist\", \"title\": \"Mist\", \"background\": \"#1E242B\", \"foreground\": \"#FFFFFF\", \"accent\": \"#94A3B8\"}, {\"uid\": \"sea\", \"title\": \"Sea\", \"background\": \"#082220\", \"foreground\": \"#FFFFFF\", \"accent\": \"#14B8A6\"}, {\"uid\": \"neptune\", \"title\": \"Neptune\", \"background\": \"#0A1931\", \"foreground\": \"#FFFFFF\", \"accent\": \"#38BDF8\"}, {\"uid\": \"goulash\", \"title\": \"Goulash\", \"background\": \"#28110B\", \"foreground\": \"#FFFFFF\", \"accent\": \"#EA580C\"}, {\"uid\": \"orbit\", \"title\": \"Orbit\", \"background\": \"#1B0B2E\", \"foreground\": \"#FFFFFF\", \"accent\": \"#A855F7\"}, {\"uid\": \"bubbleGum\", \"title\": \"Bubble Gum\", \"background\": \"#2B0C1E\", \"foreground\": \"#FFFFFF\", \"accent\": \"#F472B6\"}, {\"uid\": \"cloud\", \"title\": \"Cloud\", \"background\": \"#18222D\", \"foreground\": \"#FFFFFF\", \"accent\": \"#7DD3FC\"}, {\"uid\": \"crystal\", \"title\": \"Crystal\", \"background\": \"#082026\", \"foreground\": \"#FFFFFF\", \"accent\": \"#22D3EE\"}, {\"uid\": \"midnight\", \"title\": \"Midnight\", \"background\": \"#09090B\", \"foreground\": \"#FFFFFF\", \"accent\": \"#CBD5E1\"}]",
        camera_filter_palette: "true",
        camera_filter_palette_enabled: "true",
        overlay_picker_enabled: "true",
        presets_enabled: "true"
    });


    // ===== PHOTOBOOTH RIÊNG CỦA TÔI =====
    // Chỉ cần sửa 2 chỗ: MY_BASE (nơi lưu ảnh) và danh sách MY_FRAMES.
    // Mỗi khung cần 2 file đặt cùng một chỗ (không cần thư mục):
    //   MY_BASE/<id>.png        (khung 1080x1080, ô trong suốt)
    //   MY_BASE/<id>_icon.png   (icon 256x256)
    try {
        var MY_BASE = "https://raw.githubusercontent.com/camt39/LocketGold/main/images";
        var LEGACY_MY_BASE = "https://two1710.github.io/photobooth";
        var MY_FRAMES = [
            { id: "my_4o_01", vi: "Khung 4 Ô Hồng", en: "Pink 4-Cell", c1: "#FF6FA5", c2: "#FFD1E3" },
            { id: "my_hk_02", vi: "Hello Kitty 4 Ô", en: "Hello Kitty 4-Cell", c1: "#FF70A6", c2: "#FFD6E8" },
            { id: "my_hk_01", vi: "Khung Polaroid Hồng", en: "Pink Polaroid", c1: "#FF8FB5", c2: "#FFD6E4" },
            { id: "my_toion_01", vi: "Tôi Ổn", en: "I'm Fine", c1: "#5A4A3C", c2: "#A8683C" },
            { id: "cmt_anhdim", vi: "Bình luận Ảnh Dìm", en: "Anh Dim Comment", c1: "#E84C64", c2: "#FF8798" },
            { id: "cmt_binh_luan_minh_tue", vi: "Bình luận Minh Tuệ", en: "Minh Tue Comment", c1: "#5B7FA3", c2: "#A7C7E8" },
            { id: "cmt_chi_can_mot_vet_xuoc", vi: "Chỉ Cần Một Vết Xước", en: "Just One Scratch", c1: "#111827", c2: "#4B5563" },
            { id: "cmt_chuano", vi: "Bông Hoa Chưa Nở", en: "Not Full Yet Comment", c1: "#2196D2", c2: "#F75E77" },
            { id: "cmt_dichup", vi: "Đi Chụp", en: "Going to Take Photos", c1: "#43A7A1", c2: "#FF626B" },
            { id: "cmt_duanma", vi: "Dự Án Ma", en: "Ghost Project", c1: "#528DB8", c2: "#D9E5ED" },
            { id: "cmt_flash", vi: "Bật Flash", en: "Flash On", c1: "#2E6B8D", c2: "#D44C68" },
            { id: "cmt_locket", vi: "Locket Việt Nam", en: "Locket Vietnam", c1: "#F2B600", c2: "#FFE38A" },
            { id: "cmt_phai_luon_tu_te", vi: "Phải Luôn Tử Tế", en: "Always Be Kind", c1: "#222222", c2: "#555555" },
            { id: "cmt_posst", vi: "Bài Đăng", en: "Post", c1: "#7D7A95", c2: "#C6C3D9" },
            { id: "cmt_siuu", vi: "Siuu", en: "Siuu", c1: "#3C9D8F", c2: "#BCE6DB" },
            { id: "cmt_sontung", vi: "Sơn Tùng M-TP", en: "Son Tung M-TP", c1: "#D84C68", c2: "#FFADB7" },
            { id: "cmt_xinh", vi: "Xinh", en: "Pretty", c1: "#43A6C8", c2: "#FF90A5" },
            { id: "pb_khung1_film_nostalgia", vi: "Film hoài niệm", en: "Film Nostalgia", c1: "#8A5A3B", c2: "#D9B38C" },
            { id: "pb_khung1_frame_classic_pb", vi: "Khung Photobooth Cổ điển", en: "Classic Photo Booth Frame", c1: "#3B332D", c2: "#D8C9AE" },
            { id: "pb_khung1_han_toan", vi: "Hận Toán", en: "Han Toan", c1: "#2879B9", c2: "#A9D8F2" },
            { id: "pb_khung1_hello_kitty_hong_pastel", vi: "Hello Kitty Hồng Pastel", en: "Hello Kitty Pink Pastel", c1: "#FF70A6", c2: "#FFD6E8" },
            { id: "pb_khung1_hello_kitty_pastel_ngot_ngao", vi: "Hello Kitty Pastel Ngọt Ngào", en: "Sweet Pastel Hello Kitty", c1: "#F58AB5", c2: "#FFE1EC" },
            { id: "pb_khung1_hoa_pastel_vien_xanh_xinh", vi: "Hoa Pastel Viền Xanh Xinh", en: "Pretty Pastel Flowers with Blue Border", c1: "#70AFC5", c2: "#D7EFCF" },
            { id: "pb_khung1_mat_tin_hieu", vi: "Mất Tín Hiệu", en: "Lost Signal", c1: "#252525", c2: "#E84B4B" },
            { id: "pb_khung1_ong_troi_that_bat_cong", vi: "Ông trời thật bất công", en: "Life Is So Unfair", group_vi: "Lối Sống", c1: "#252525", c2: "#F5E6CE" },
            { id: "pb_khung1_tao_song_sao", vi: "Tao sống sao?", en: "How Am I Supposed to Live?", group_vi: "Lối Sống", c1: "#2A2A2A", c2: "#E8E8E8" },
            { id: "pb_khung1_thieu_vang_ngot_ngao_cua_em", vi: "thiếu vắng ngọt ngào của em", en: "Missing Your Sweetness", group_vi: "Lối Sống", c1: "#513B39", c2: "#F2D7D4" },
            { id: "pb_khung1_tuyet_vong", vi: "tuyệt vọng", en: "Hopeless", group_vi: "Lối Sống", c1: "#222222", c2: "#E5E5E5" },
            { id: "pb_khung1_uoc_gi_buon_cung_ra_tien", vi: "uoc gi buon cung ra tien", en: "Wish Sadness Paid Money", group_vi: "Lối Sống", c1: "#252525", c2: "#E8D8B8" },
            { id: "pb_khung1_xinh_gai_tinh_quai", vi: "Xinh gái tinh quái", en: "Pretty and Mischievous", group_vi: "Lối Sống", c1: "#3A2E3D", c2: "#EBC8DF" },
            { id: "pb_khung1_yeu_giau_chu_co_phai_yeu_dau_dau_ma_doi_ghen", vi: "có gì đâu mà ghen?", en: "It's a Secret Crush, Why Are You Jealous?", group_vi: "Lối Sống", c1: "#262626", c2: "#E8E1D8" },
            { id: "pb_khung1_99_phan_tram_co_the_la_ngai", vi: "99% ngại", en: "99% Shy", group_vi: "Lối Sống", c1: "#252525", c2: "#F0E8D9" },
            { id: "pb_khung1_ban_la_gi_ma_toi_phai_ban_tam", vi: "bạn là gì mà tôi phải bận tâm?", en: "Who Are You for Me to Care?", group_vi: "Lối Sống", c1: "#292929", c2: "#EFEFEF" },
            { id: "pb_khung1_chua_som", vi: ".", en: "This Pretty, Maybe in the Next Life", group_vi: "Lối Sống", c1: "#333333", c2: "#F3E5D5" },
            { id: "pb_khung1_dech_quan_tam", vi: "dech quan tam", en: "Don't Care", group_vi: "Lối Sống", c1: "#5D7FAF", c2: "#E6EAF2" },
            { id: "pb_khung1_hoang_tu_am_o", vi: "Hoàng tử", en: "Awkward Prince", group_vi: "Lối Sống", c1: "#292929", c2: "#EFE8DC" },
            { id: "pb_khung1_kho_do_danh", vi: "Khó dỗ dành", en: "Too Much to Handle", group_vi: "Lối Sống", c1: "#292929", c2: "#EFEFEF" },
            { id: "pb_khung1_khong_can_ai_duyet", vi: "k cần ai duyệt", en: "No One's Approval Needed", group_vi: "Lối Sống", c1: "#303030", c2: "#E8E8E8" },
            { id: "pb_khung1_khong_tin_dan_ong", vi: "Không tin đàn ông!", en: "Don't Trust Men", group_vi: "Lối Sống", c1: "#252525", c2: "#F0E0E0" },
            { id: "pb_khung1_loi_cua_tao_a", vi: "Lỗi tao?", en: "Is It My Fault?", group_vi: "Lối Sống", c1: "#252525", c2: "#EEEEEE" },
            { id: "pb_khung1_me_con_dien", vi: "Mẹ con điên =)))", en: "We're Crazy =)))", group_vi: "Lối Sống", c1: "#333333", c2: "#F2E8DB" },
            { id: "pb_khung1_met5_ma_cai_toi5m1", vi: "m5 cai toi 5m", en: "Exhausted, but My Ego Is Huge", group_vi: "Lối Sống", c1: "#292929", c2: "#EAEAEA" },
            { id: "pb_khung1_mo_long_lan_nao_la_du_ma_lan_do", vi: "Mở lòng", en: "Every Time I Open Up, It Hurts", group_vi: "Lối Sống", c1: "#292929", c2: "#EEE2D8" },
            { id: "pb_khung1_noi_ko_buon_la_noi_doi", vi: "ko buồn là nói dối", en: "Saying I'm Fine Is a Lie, Whatever", group_vi: "Lối Sống", c1: "#292929", c2: "#EDE7E1" },
            { id: "trend_camera_an_ninh", vi: "Camera An Ninh", en: "Security Camera", group_vi: "Trending", c1: "#5E6872", c2: "#E2E7EB" },
            { id: "trend_chat_nhom_leak", vi: "Chat Nhóm Leak", en: "Leaked Group Chat", group_vi: "Trending", c1: "#1685F8", c2: "#D7EAFE" },
            { id: "trend_giao_vien_cham_bai", vi: "Giáo Viên Chấm Bài", en: "Teacher Grading", group_vi: "Trending", c1: "#B9424D", c2: "#F4D9D9" },
            { id: "trend_hoa_don_di_choi", vi: "Hóa Đơn Đi Chơi", en: "Going Out Bill", group_vi: "Trending", c1: "#A57B47", c2: "#F4E6C8" },
            { id: "trend_nhiem_vu_hom_nay_la", vi: "Nhiệm vụ hôm nay là", en: "Today's Mission", group_vi: "Trending", c1: "#49A86D", c2: "#D9F0DF" },
            { id: "trend_thong_bao_ngan_hang", vi: "Thông báo ngân hàng", en: "Bank Notification", group_vi: "Trending", c1: "#39A96B", c2: "#D8F1E2" },
            { id: "trend_ve_giu_xe", vi: "Vé Giữ Xe", en: "Parking Ticket", group_vi: "Trending", c1: "#78A66C", c2: "#E1EBD5" },
            { id: "trend_vo_hoc_sinh", vi: "Phiếu bé ngoan", en: "Phiếu bé ngoan", group_vi: "Trending", c1: "#C45252", c2: "#F5DFDF" },
            { id: "trend_bang_tin_khan", vi: "Bảng tin khẩn", en: "Breaking News", group_vi: "Trending", c1: "#D7262E", c2: "#1B263B" },
            { id: "trend_binh_luan_duoc_ghim", vi: "Bình Luận Được Ghim", en: "Pinned Comment", group_vi: "Trending", c1: "#89929B", c2: "#E5E9ED" },
            { id: "pb_khung1_card", vi: "Card Photobooth", en: "Photo Booth Card", c1: "#7E6B5A", c2: "#EFE3D5" },
            { id: "pb_khung1_iphone", vi: "iPhone", en: "iPhone", c1: "#343434", c2: "#E8E8E8" },
            { id: "pb_khung1_khong_buong", vi: "Kh\u00F4ng Bu\u00F4ng", en: "Don't Let Go", c1: "#3F5E68", c2: "#D5E8E8" },
            { id: "pb_khung1_spotifyPC", vi: "Spotify PC", en: "Spotify PC", c1: "#1F1F1F", c2: "#1DB954" },
            { id: "pb_khung4_hoi_ban_hoat_hinh", vi: "Hội Bạn Hoạt Hình", en: "Cartoon Friends", c1: "#F18CC5", c2: "#FFE1F0" },
            { id: "pb_khung4_holo_4cut", vi: "Holo 4 Cut", en: "Holo 4 Cut", c1: "#9B78C8", c2: "#E8DDF7" },
            { id: "pb_khung4_i_love_you", vi: "I Love You", en: "I Love You", c1: "#B3846A", c2: "#F3E5D7" },
            { id: "pb_khung4_inspire_arena", vi: "Inspire Arena", en: "Inspire Arena", c1: "#287AC5", c2: "#D6ECFA" },
            { id: "pb_khung4_ios_home", vi: "iOS Home", en: "iOS Home", c1: "#48A9E8", c2: "#D8F0FD" },
            { id: "pb_khung4_jack97", vi: "Jack 97", en: "Jack 97", c1: "#E7B546", c2: "#F5E8C9" },
            { id: "pb_khung4_khung_long_pastel", vi: "Khủng Long Pastel", en: "Pastel Dinosaurs", c1: "#B6D995", c2: "#EAF4D9" },
            { id: "pb_khung4_locket_reactions", vi: "Locket Reactions", en: "Locket Reactions", c1: "#343434", c2: "#F4C542" },
            { id: "pb_khung4_loopy_tra_sua", vi: "Loopy Trà Sữa", en: "Loopy Milk Tea", c1: "#F18BAE", c2: "#FFE1E9" },
            { id: "pb_khung4_meo_tiem_banh", vi: "Mèo Tiệm Bánh", en: "Bakery Cats", c1: "#E8A978", c2: "#F9E8C9" },
            { id: "pb_khung4_merry_christmas", vi: "Merry Christmas", en: "Merry Christmas", c1: "#111111", c2: "#E5D6D0" },
            { id: "pb_khung4_minions", vi: "Minions", en: "Minions", c1: "#F8D13C", c2: "#DDECF8" },
            { id: "pb_khung4_ngay_moi", vi: "Ngày Mới", en: "A New Day", c1: "#35A66A", c2: "#EBD1E1" },
            { id: "pb_khung4_one_piece", vi: "One Piece", en: "One Piece", c1: "#F4A93F", c2: "#D9E8F4" },
            { id: "pb_khung4_pudding_vang", vi: "Pudding Vàng", en: "Yellow Pudding", c1: "#F2B86E", c2: "#FFF0CE" },
            { id: "pb_khung4_ripped_paper_4cut", vi: "Ripped Paper 4 Cut", en: "Ripped Paper 4 Cut", c1: "#C24042", c2: "#F3DDD5" },
            { id: "pb_khung4_scrapbook_do", vi: "Scrapbook Đỏ", en: "Red Scrapbook", c1: "#A83332", c2: "#F3E6D9" },
            { id: "pb_khung4_scrapbook_ripped_4cut", vi: "Scrapbook Ripped 4 Cut", en: "Scrapbook Ripped 4 Cut", c1: "#8B684A", c2: "#EADCCB" },
            { id: "pb_khung4_scrapbook_xanh", vi: "Scrapbook Xanh", en: "Blue Scrapbook", c1: "#8BB6D2", c2: "#E5F1F8" },
            { id: "pb_khung4_snoopy", vi: "Snoopy", en: "Snoopy", c1: "#82B9DC", c2: "#DDEFFC" },
            { id: "pb_khung4_snoopy_instagram", vi: "Snoopy Instagram", en: "Snoopy Instagram", c1: "#F6A0C1", c2: "#FCE3ED" },
            { id: "pb_khung4_soulmate_film", vi: "Soulmate Film", en: "Soulmate Film", c1: "#6A5142", c2: "#E7D6BD" },
            { id: "pb_khung4_tho_dau_tay", vi: "Thỏ Dâu Tây", en: "Strawberry Bunny", c1: "#E58AA5", c2: "#FBE2E9" },
            { id: "pb_khung4_thuy_thu_mat_trang", vi: "Thủy Thủ Mặt Trăng", en: "Sailor Moon", c1: "#E783C2", c2: "#F8DDF1" },
            { id: "pb_khung4_tiem_banh_mat_ong", vi: "Tiệm Bánh Mật Ong", en: "Honey Bakery", c1: "#F1B976", c2: "#F9E7BE" },
            { id: "pb_khung4_totoro", vi: "Totoro", en: "Totoro", c1: "#90AE7A", c2: "#E5EEDB" },
            { id: "pb_khung4_totoro_rung_xanh", vi: "Totoro Rừng Xanh", en: "Totoro Forest", c1: "#6D9A76", c2: "#DCEBDD" },
            { id: "pb_khung4_vit_da_ngoai", vi: "Vịt Dã Ngoại", en: "Duck Picnic", c1: "#F0C05C", c2: "#F9EBC6" },
            { id: "pb_khung4_vit_vuon_hoa", vi: "Vịt Vườn Hoa", en: "Duck Flower Garden", c1: "#E6A1C1", c2: "#F7E1EC" },
            { id: "pb_khung4_cham_bi", vi: "Chấm Bi", en: "Polka Dots", c1: "#F27AA5", c2: "#FFE1EC" },
            { id: "pb_khung4_cham_bi_den", vi: "Chấm Bi Đen", en: "Black Polka Dots", c1: "#242424", c2: "#A6A6A6" },
            { id: "pb_khung4_denim_ripped_2x2", vi: "Denim Rách 4 Ô", en: "Ripped Denim 4-Cell", c1: "#315F91", c2: "#9BB9D6" },
            { id: "pb_khung4_film", vi: "Film 4 Ô", en: "4-Cell Film", c1: "#353535", c2: "#D6C4A3" },
            { id: "pb_khung4_foto_lush", vi: "Foto Lush", en: "Foto Lush", c1: "#E78B78", c2: "#F5D5B7" },
            { id: "pb_khung4_happy_birthday", vi: "Chúc Mừng Sinh Nhật", en: "Happy Birthday", c1: "#F27E9D", c2: "#FFD56A" },
            { id: "pb_khung4_happy_snap", vi: "Happy Snap", en: "Happy Snap", c1: "#F7B842", c2: "#FFE69A" },
            { id: "pb_khung4_koala_may_xanh", vi: "Koala Mây Xanh", en: "Koala Blue Clouds", c1: "#62B8D5", c2: "#C5ECF5" },
            { id: "pb_khung4_kuromi_no_tim", vi: "Kuromi Nơ Tím", en: "Kuromi Purple Bow", c1: "#7951A1", c2: "#E6B7F2" },
            { id: "pb_khung4_likeble", vi: "Likeble", en: "Likeble", c1: "#E978A5", c2: "#F8C5D8" },
            { id: "pb_khung4_shin1", vi: "Shin 1", en: "Shin 1", c1: "#4A9A67", c2: "#B8D77B" },
            { id: "pb_khung4_shin2", vi: "Shin 2", en: "Shin 2", c1: "#3D8F76", c2: "#B4DCCB" },
            { id: "pb_khung4_shin3", vi: "Shin 3", en: "Shin 3", c1: "#E75A4F", c2: "#F6C36A" },
            { id: "pb_khung4_sky_diary", vi: "Nhật Ký Bầu Trời", en: "Sky Diary", c1: "#70B7E5", c2: "#D6EEFF" },
            { id: "pb_khung4_smile", vi: "Nụ Cười", en: "Smile", c1: "#F5C84C", c2: "#FFD6A5" },
            { id: "pb_khung4_so_cool", vi: "So Cool", en: "So Cool", c1: "#3E83B8", c2: "#A9D9F0" }
            // thêm khung mới: { id: "my_4o_02", vi: "...", en: "...", c1: "#hex", c2: "#hex" },
        ];
        var MY_VER = 6;   // tăng số này khi đổi ảnh để app tải lại, tránh dùng bản cũ trong bộ nhớ đệm
        var SEC_VI = "Photobooth & Khung ảnh (beta)", SEC_EN = "Photobooth & Frame (beta)";

        var cfgM = JSON.parse(obj.entries.camera_filter_config || "{}");
        cfgM.remote_filters = cfgM.remote_filters || [];
        cfgM.picker_filters = cfgM.picker_filters || [];
        cfgM.sheet_filters = cfgM.sheet_filters || [];
        var ids = [], idsOnePhoto = [], idsTwoPhotos = [], idsThreePhotos = [], idsFourPhotos = [], idsCmt = [], idsLifestyle = [], idsTrending = [];
        MY_FRAMES.forEach(function (m) {
            var assetBase = m.id.indexOf("my_") === 0 ? LEGACY_MY_BASE : MY_BASE;
            var img = assetBase + "/" + m.id + ".png?v=" + MY_VER;
            var ico = m.id.indexOf("my_") === 0 ? assetBase + "/" + m.id + "_icon.png?v=" + MY_VER : img;
            var category = m.group_vi || (m.id.indexOf("pb_khung1_") === 0 ? "Photobooth 1 \u1EA2nh \uD83D\uDCF8"
                : m.id.indexOf("pb_khung4_") === 0 ? "Photobooth 4 \u1EA2nh \uD83D\uDCF8"
                : m.id.indexOf("cmt_") === 0 ? "CMT"
                : SEC_VI);
            var entry = {
                uid: m.id, id: m.id, name: m.vi, title: { en: m.en, vi: m.vi },
                category: category, prompt: m.en, style: "cutout", overlay: true,
                imageUrl: img, iconUrl: ico, overlayImageUrl: img, overlayImageURL: img,
                tintColor: m.c2, colors: [m.c1, m.c2], captureButtonColors: [m.c1, m.c2],
                icon: { url: ico, iconUrl: ico, remoteImage: ico, sfSymbol: "heart.fill", symbol: "heart.fill", emoji: "" },
                outputUrl: null, badge: "NEW", is_ai: false,
                filterType: "cutout", type: "normal", filter_type: "normal",
                is_photobooth: false, photobooth_template_id: null, productUrl: null,
                textColor: "#FFFFFF", referenceImages: [], scale: 100, offset_x: 0, offset_y: 0
            };
            cfgM.remote_filters = cfgM.remote_filters.filter(function (f) { return f.uid !== m.id; });
            cfgM.remote_filters.push(entry);
            if (cfgM.picker_filters.indexOf(m.id) < 0) cfgM.picker_filters.push(m.id);
            if (m.group_vi === "Lối Sống") idsLifestyle.push(m.id);
            else if (m.group_vi === "Trending") idsTrending.push(m.id);
            else if (m.id.indexOf("pb_khung1_") === 0) idsOnePhoto.push(m.id);
            else if (m.id.indexOf("pb_khung2_") === 0) idsTwoPhotos.push(m.id);
            else if (m.id.indexOf("pb_khung4_") === 0) idsFourPhotos.push(m.id);
            else if (m.id.indexOf("cmt_") === 0) idsCmt.push(m.id);
            else ids.push(m.id);
        });
        var availableFilterIds = Object.create(null);
        cfgM.remote_filters.forEach(function (f) {
            var filterId = f && (f.uid || f.id);
            if (filterId) availableFilterIds[filterId] = true;
        });
        var groups = [], groupedFilterIds = Object.create(null);
        var groupTemplates = [
            {"id":"group_photobooth","title":{"en":"PhotoBooth 4 \u1ea3nh \ud83d\udcf8","vi":"PhotoBooth 4 \u1ea3nh \ud83d\udcf8"},"filter_ids":["pb_khung4_merry_christmas","pb_khung4_christmas_palette","pb_khung4_happy_birthday","pb_khung4_shin1","pb_khung4_shin2","pb_khung4_shin3","pb_khung4_smile","pb_khung4_scrapbook_do","pb_khung4_inspire_arena","pb_khung4_my_vault","pb_khung4_cham_bi","pb_khung4_cham_bi_den","pb_khung4_likeble","pb_khung4_razzle","pb_khung4_your_title","pb_khung4_soulmate_film","pb_khung4_mimi","pb_khung4_fairy_film","pb_khung4_foto_lush","pb_khung4_photoism","pb_khung4_twinkle_booth","pb_khung4_equinox","pb_khung4_i_love_you","pb_khung4_film","pb_khung4_dream_cream","pb_khung4_berry_days","pb_khung4_scrapbook","pb_khung4_so_cool","pb_khung4_happy_snap","pb_khung4_sky_diary","pb_khung4_4cut","pb_khung4_holo_4cut","pb_khung4_scrapbook_ripped_4cut","pb_khung4_ripped_paper_4cut","pb_khung4_denim_ripped_2x2","pb_khung4_dem_day_sao","pb_khung4_stardust","pb_khung4_kodak400","pb_khung4_bloom_diary","pb_khung4_besties","pb_khung4_snoopy_instagram","pb_khung4_ngay_moi","pb_khung4_ios_home","pb_khung4_locket_reactions","pb_khung4_jack97"]},
            {"id":"group_photobooth_2","title":{"en":"Hai \u0110\u1ee9a M\u1ed9t Khung \ud83d\udc9e","vi":"Hai \u0110\u1ee9a M\u1ed9t Khung \ud83d\udc9e"},"filter_ids":["pb_khung2_Polaroid_vintage","pb_khung2_merry_christmas","pb_khung2_soulmate","pb_khung2_love_postcard","pb_khung2_camera_pic","pb_khung2_anhdep","pb_khung2_di_choi_thoi","pb_khung2_thelove","pb_khung2_outfit","pb_khung2_thu_tinh","pb_khung2_tin_nong","pb_khung2_thang_ngay_ben_nhau","pb_khung2_may_anh","pb_khung2_ki_niem","pb_khung2_khi_tinh_iu_den","pb_khung2_khi_e_vang","pb_khung2_dieu_em_uoc_ao","pb_khung2_shin_chan","pb_khung2_cafeday","pb_khung2_dual_camera","pb_khung2_anhco","pb_khung2_len_do"]},
            {"id":"group_trend_comment_tiktok","title":{"en":"C\u01b0 D\u00e2n M\u1ea1ng N\u00f3i G\u00ec \ud83d\udcac","vi":"C\u01b0 D\u00e2n M\u1ea1ng N\u00f3i G\u00ec \ud83d\udcac"},"filter_ids":["cmt_siuu","cmt_phai_luon_tu_te","cmt_chi_can_mot_vet_xuoc","cmt_sontung","cmt_locket","cmt_binh_luan_minh_tue","cmt_xinh","cmt_posst","cmt_flash","cmt_duanma","cmt_dichup","cmt_chuano","cmt_anhdim","cmt_lien_quan_love_lop"]},
            {"id":"group_camera_filters","title":{"en":"Camera Filter \ud83c\udf9e\ufe0f","vi":"Camera Filter \ud83c\udf9e\ufe0f"},"filter_ids":["photo_effect_co_dien","photo_effect_dem_xanh","photo_effect_film","photo_effect_matte","photo_effect_nhat","photo_effect_pastel","photo_effect_teal_va_cam","photo_effect_trang_den","photo_effect_tuong_phan","photo_effect_am_ap","photo_effect_mat_lanh","photo_effect_am_mat_ong","photo_effect_blue_hour","photo_effect_film_nau","photo_effect_hong_milk","photo_effect_lo_sang_film","photo_effect_matcha","photo_effect_tim_y2k","photo_effect_xanh_film"]},
            {"id":"group_single_frame","title":{"en":"Khung Vi\u1ec1n Hot Trend \ud83d\uddbc\ufe0f","vi":"Khung Vi\u1ec1n Hot Trend \ud83d\uddbc\ufe0f"},"filter_ids":["pb_khung1_locket_camera","pb_khung1_spotifyPC","pb_khung1_spotify_hong","pb_khung1_camfuji","pb_khung1_menu_ios","pb_khung1_iphone","pb_khung1_tivi","pb_khung1_the_gioi_cua_2_ta","pb_khung1_Camera_iPhone","pb_khung1_khong_buong","pb_khung1_selflove","pb_khung1_thu_tinh","pb_khung1_ptb","pb_khung1_oi_tinh_yeu","pb_khung1_card","pb_khung1_love_e_nhiu","pb_khung1_ki_niem_tuoi_dep","pb_khung1_ins","pb_khung1_hoi_chieu_troi_mua","pb_khung1_dia","pb_khung1_chuong_cuoi","pb_khung1_maytinh","pb_khung1_mat_tin_hieu","pb_khung1_ronaldo_cr7","pb_khung1_snoopy_may_anh"]},
            {"id":"group_trend","title":{"en":"Trend Hot \ud83d\udd25","vi":"Trend Hot \ud83d\udd25"},"filter_ids":["trend_gay_meter","weekday_depth","pb_khung1_chua_som","trend_bang_tin_khan","trend_ve_giu_xe","trend_vo_hoc_sinh","trend_giao_vien_cham_bai","trend_nhiem_vu_hom_nay_la","trend_hoa_don_di_choi","trend_binh_luan_duoc_ghim","trend_camera_an_ninh","trend_thong_bao_ngan_hang","trend_chat_nhom_leak"]},
            {"id":"group_mood_quotes","title":{"en":"T\u00e2m Tr\u1ea1ng & C\u00e0 Kh\u1ecba \ud83d\udcac","vi":"T\u00e2m Tr\u1ea1ng & C\u00e0 Kh\u1ecba \ud83d\udcac"},"filter_ids":["pb_khung1_khong_can_ai_duyet","pb_khung1_ban_la_gi_ma_toi_phai_ban_tam","pb_khung1_ong_troi_that_bat_cong","pb_khung1_yeu_giau_chu_co_phai_yeu_dau_dau_ma_doi_ghen","pb_khung1_me_con_dien","pb_khung1_thieu_vang_ngot_ngao_cua_em","pb_khung1_loi_cua_tao_a","pb_khung1_tao_song_sao","pb_khung1_tuyet_vong","pb_khung1_dech_quan_tam","pb_khung1_met5_ma_cai_toi5m1","pb_khung1_99_phan_tram_co_the_la_ngai","pb_khung1_noi_ko_buon_la_noi_doi","pb_khung1_mo_long_lan_nao_la_du_ma_lan_do","pb_khung1_uoc_gi_buon_cung_ra_tien","pb_khung1_han_toan","pb_khung1_khong_tin_dan_ong","pb_khung1_kho_do_danh","pb_khung1_xinh_gai_tinh_quai","pb_khung1_song_basic","pb_khung1_hoang_tu_am_o","pb_khung1_siri_tua_den_doan_giau","pb_khung1_siri_khoi_phuc_so_du","pb_khung1_nhin_lai_quang_thoi_gian","pb_khung1_ngoc_nghech"]},
            {"id":"group_goofy","title":{"en":"R\u1ea1p Xi\u1ebfc Trung \u01af\u01a1ng \ud83e\udd2a","vi":"R\u1ea1p Xi\u1ebfc Trung \u01af\u01a1ng \ud83e\udd2a"},"filter_ids":["pb_khung1_meme_meo","pb_khung1_faker","pb_khung3_fruit","pb_khung1_mona_lisa","pb_khung2_monkey","pb_khung1_messi","pb_khung1_ronaldo_cup","pb_khung2_cuoi_vespa","pb_khung1_anh_tho","pb_khung1_the_hinh","pb_khung1_matmoc"]},
            {"id":"group_frames","title":{"en":"Khung Xinh H\u1ebft C\u1ee9u \ud83c\udf80","vi":"Khung Xinh H\u1ebft C\u1ee9u \ud83c\udf80"},"filter_ids":["pb_khung1_color","pb_khung1_meow","pb_khung1_sao_nen_trang","pb_khung1_nen_mua","pb_khung1_cute","pb_khung1_luffy","pb_khung1_frame_classic_pb","pb_khung1_hello_kitty_pastel_ngot_ngao","pb_khung1_hello_kitty_hong_pastel","pb_khung1_pastel_vien_ren","pb_khung1_hoa_pastel_vien_xanh_xinh","pb_khung1_spiderred","pb_khung1_khong_gian_xanh_pastel","pb_khung1_ngoi_sao_hong_pastel","pb_khung1_pastel_so_hai_cau","pb_khung1_shin_chan","pb_khung1_anh_hellokitty_v_sao","pb_khung1_xanh_tay_sao_vang","pb_khung1_sinh_nhat_hello_kitty","pb_khung1_y2k_silver_holo","pb_khung1_denim_ripped","pb_khung1_film_nostalgia","pb_khung1_photobooth_cute","pb_khung1_sao_kinh_mo"]},
            {"id":"group_hot_ai_3d","title":{"en":"AI 3D Hot \ud83d\udd25","vi":"AI 3D Hot \ud83d\udd25"},"filter_ids":["ai_tai_tho","ai_mu_ngu_khoc","ai_jollibee","ai_nak_ve_than","ai_gojo_satoru","ai_shopee_food","ai_fireworks","ai_harry_potter","ai_minecraft","ai_fire_flame","ai_giant_spider","ai_ocean_underwater","ai_ufo_alien","ai_sweet_hearts","ai_volcano_lava","ai_rain_storm","ai_fortnite_llama","ai_watercolor_art","ai_golden_hour"]},
            {"id":"group_mischief","title":{"en":"H\u00e0i h\u01b0\u1edbc","vi":"H\u00e0i h\u01b0\u1edbc"},"filter_ids":["okay_wig","influencer","looks_maxxing","toothless","bye_brows","ai_spooky_ghost","ai_cute_zombie"]},
            {"id":"group_appearance","title":{"en":"Ngo\u1ea1i h\u00ecnh","vi":"Ngo\u1ea1i h\u00ecnh"},"filter_ids":["bowling_ball","blonde_bleached","beard","bob_cut","buns","tatted","mohawk","braces","bye_brows","ai_rose_flower","ai_jungle_leaf"]},
            {"id":"group_event","title":{"en":"S\u1ef1 ki\u1ec7n","vi":"S\u1ef1 ki\u1ec7n"},"filter_ids":["pb_khung1_locket","slimed","princess","disco_lights","cash_money","happy_birthday"]},
            {"id":"group_cute","title":{"en":"D\u1ec5 th\u01b0\u01a1ng","vi":"D\u1ec5 th\u01b0\u01a1ng"},"filter_ids":["cutesy","sticker_face","flower_crown","love_bug"]},
            {"id":"group_costume","title":{"en":"Trang ph\u1ee5c","vi":"Trang ph\u1ee5c"},"filter_ids":["wedding","cowboy_cowgirl","giraffe","clown","ai_shrek_ogre","ai_superhero_cape","ai_pirate_hat"]},
            {"id":"group_holiday","title":{"en":"Ng\u00e0y l\u1ec5","vi":"Ng\u00e0y l\u1ec5"},"filter_ids":["easter_bunney_cutout","easter_chick_cutout","bearded","leprechaun","lucky_face","ai_sweet_hearts","elf_cutout","santa_cutout","frosty"]}
        ];
        groupTemplates.forEach(function (group) {
            var validIds = group.filter_ids.filter(function (id) { return !!availableFilterIds[id]; });
            if (!validIds.length) return;
            validIds.forEach(function (id) { groupedFilterIds[id] = true; });
            groups.push({ id: group.id, title: group.title, filter_ids: validIds, filterIds: validIds });
        });
        function addRemainingGroup(id, title, filterIds) {
            var remaining = filterIds.filter(function (filterId) {
                return availableFilterIds[filterId] && !groupedFilterIds[filterId];
            });
            if (!remaining.length) return;
            remaining.forEach(function (filterId) { groupedFilterIds[filterId] = true; });
            groups.push({ id: id, title: title, filter_ids: remaining, filterIds: remaining });
        }
        addRemainingGroup("group_photobooth_1_other", { en: "Photobooth 1 Photo", vi: "Photobooth 1 Photo" }, idsOnePhoto);
        addRemainingGroup("group_photobooth_2_other", { en: "Two Photo Frames", vi: "Two Photo Frames" }, idsTwoPhotos);
        addRemainingGroup("group_photobooth_4_other", { en: "Photobooth 4 Photos", vi: "Photobooth 4 Photos" }, idsFourPhotos);
        addRemainingGroup("group_lifestyle_other", { en: "Lifestyle", vi: "Lifestyle" }, idsLifestyle);
        addRemainingGroup("group_trending_other", { en: "Trending", vi: "Trending" }, idsTrending);
        addRemainingGroup("group_cmt_other", { en: "Comments", vi: "Comments" }, idsCmt);
        addRemainingGroup("group_other_filters", { en: "Other Filters", vi: "Other Filters" }, ids);
        var ownGroupTitles = [SEC_VI, SEC_EN, "Photobooth 1 Photo", "Photobooth 4 Photos", "Lifestyle", "CMT", "Comments", "Trending"].concat(groupTemplates.map(function (group) { return group.title.en; }));
        cfgM.sheet_filters = groups.concat(cfgM.sheet_filters.filter(function (g) {
            var title = g && g.title;
            var vi = typeof title === "string" ? title : title && title.vi;
            var en = typeof title === "object" && title ? title.en : "";
            return ownGroupTitles.indexOf(vi) < 0 && ownGroupTitles.indexOf(en) < 0;
        }));
        obj.entries.camera_filter_config = JSON.stringify(cfgM);
    } catch (e) {}
}


$done({ body: JSON.stringify(obj) });
}
