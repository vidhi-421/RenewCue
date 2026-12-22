import 'dart:io';

import 'package:serverpod/protocol.dart' show Protocol;
import 'package:serverpod/serverpod.dart';

// Authentication and all data access stay with Supabase.
class _NoEndpoints extends EndpointDispatch {
  @override
  void initializeEndpoints(Server server) {}
}

Future<void> main(List<String> args) async {
  final index = File('web/index.html');
  if (!await index.exists()) {
    throw StateError(
      'Run npm run build:serverpod before starting the gateway.',
    );
  }
  final pod = Serverpod(args, Protocol(), _NoEndpoints());
  pod.webServer.addRoute(
    StaticRoute.file(index, cacheControlFactory: StaticRoute.noStore()),
    '/',
  );
  pod.webServer.addRoute(
    StaticRoute.directory(
      Directory('web'),
      cacheControlFactory: StaticRoute.privateNoCache(),
    ),
    '/',
  );
  await pod.start();
}
