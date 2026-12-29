plugins {
    id("com.android.ai-pack")
}

// The language model as an install-time pack, so Google Play delivers it together with the app. tools/ai/fetch.sh puts it in place.
aiPack {
    packName = "pip_pack"
    dynamicDelivery {
        deliveryType = "install-time"
    }
}
