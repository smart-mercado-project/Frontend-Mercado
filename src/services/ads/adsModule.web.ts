/**
 * Stands in for the AdMob SDK in the web bundle.
 *
 * The SDK is native only and has no web build, so bundling it for web fails
 * on its native view components. The runtime never reaches it there anyway:
 * `adsSupport` answers 'web' before anything is required. Metro swaps this
 * file in, which is explicit and does not depend on a platform suffix
 * resolving, which in this project it does not always do.
 */
export default {};
