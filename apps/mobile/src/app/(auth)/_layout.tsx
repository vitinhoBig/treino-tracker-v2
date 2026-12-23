import { Stack } from 'expo-router';

// Which screen the group opens when none is named, as when the route guard redirects here. Without
// it the router takes the shortest file name, so a new screen could take sign-in's place. It also
// puts sign-in underneath when another screen of this group is opened by address.
export const unstable_settings = { anchor: 'sign-in' };

// Signed-out screens. The root layout shows this group only to someone who isn't signed in.
export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
