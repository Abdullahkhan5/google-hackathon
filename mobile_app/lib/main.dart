import 'package:flutter/material.dart';
import 'package:firebase_core/firebase_core.dart';
import 'services/service_manager.dart';
import 'theme/app_theme.dart';
import 'screens/login_screen.dart';
import 'screens/dashboard_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Gracefully attempt Firebase initialization
  try {
    await Firebase.initializeApp();
  } catch (e) {
    debugPrint('Firebase not configured or initialized: $e');
  }

  final serviceManager = ServiceManager();
  await serviceManager.init();

  runApp(MyApp(serviceManager: serviceManager));
}

class MyApp extends StatelessWidget {
  final ServiceManager serviceManager;

  const MyApp({super.key, required this.serviceManager});

  @override
  Widget build(BuildContext context) {
    final activeService = serviceManager.activeService;
    final startScreen = activeService.isAuthenticated
        ? DashboardScreen(serviceManager: serviceManager)
        : LoginScreen(serviceManager: serviceManager);

    return ListenableBuilder(
      listenable: serviceManager,
      builder: (context, _) {
        return MaterialApp(
          title: 'Muhassib Khata',
          debugShowCheckedModeBanner: false,
          theme: AppTheme.lightTheme,
          home: startScreen,
        );
      },
    );
  }
}
