// =============================================================================
// *siete — Red Nacional de Estaciones de Servicio de Venezuela (24 Entidades)
// Jerarquía: Estado -> Ciudad / Pueblo -> Parroquia -> Estación PDV
// Incluye base curada en los 24 estados + cargador en vivo (+1.200 E/S reales OSM)
// + Google Maps (Calles / Satélite) + MarkerCluster + Semáforo en vivo
// =============================================================================
(function (global) {
  // Referencia oficial de los 24 estados de Venezuela (para agrupar y resolver coordenadas)
  const VE_STATES_META = [
    { name: 'Distrito Capital', lat: 10.4880, lng: -66.9036, capital: 'Caracas' },
    { name: 'Miranda',          lat: 10.3500, lng: -66.6500, capital: 'Los Teques' },
    { name: 'La Guaira',        lat: 10.6000, lng: -66.9331, capital: 'La Guaira' },
    { name: 'Carabobo',         lat: 10.1800, lng: -68.0000, capital: 'Valencia' },
    { name: 'Aragua',           lat: 10.2353, lng: -67.5911, capital: 'Maracay' },
    { name: 'Zulia',            lat: 10.6427, lng: -71.6125, capital: 'Maracaibo' },
    { name: 'Lara',             lat: 10.0647, lng: -69.3570, capital: 'Barquisimeto' },
    { name: 'Anzoátegui',       lat: 10.1362, lng: -64.6862, capital: 'Barcelona' },
    { name: 'Táchira',          lat: 7.7669,  lng: -72.2250, capital: 'San Cristóbal' },
    { name: 'Mérida',           lat: 8.5897,  lng: -71.1561, capital: 'Mérida' },
    { name: 'Bolívar',          lat: 8.2969,  lng: -62.7126, capital: 'Puerto Ordaz' },
    { name: 'Nueva Esparta',    lat: 10.9577, lng: -63.8697, capital: 'Porlamar' },
    { name: 'Falcón',           lat: 11.4045, lng: -69.6734, capital: 'Coro' },
    { name: 'Monagas',          lat: 9.7457,  lng: -63.1832, capital: 'Maturín' },
    { name: 'Sucre',            lat: 10.4539, lng: -64.1826, capital: 'Cumaná' },
    { name: 'Barinas',          lat: 8.6226,  lng: -70.2075, capital: 'Barinas' },
    { name: 'Portuguesa',       lat: 9.5597,  lng: -69.2019, capital: 'Acarigua' },
    { name: 'Trujillo',         lat: 9.3189,  lng: -70.6036, capital: 'Valera' },
    { name: 'Yaracuy',          lat: 10.3399, lng: -68.7425, capital: 'San Felipe' },
    { name: 'Guárico',          lat: 9.9115,  lng: -67.3538, capital: 'San Juan de los Morros' },
    { name: 'Apure',            lat: 7.8878,  lng: -67.4724, capital: 'San Fernando de Apure' },
    { name: 'Cojedes',          lat: 9.6612,  lng: -68.5827, capital: 'San Carlos' },
    { name: 'Delta Amacuro',    lat: 9.0581,  lng: -62.0500, capital: 'Tucupita' },
    { name: 'Amazonas',         lat: 5.6639,  lng: -67.6236, capital: 'Puerto Ayacucho' }
  ];

  // Semillas compactas de estaciones reales en los 24 estados (Estado, Ciudad/Pueblo, Parroquia, Nombre, Dirección, Lat, Lng, Semáforo, Carros, Min, 91, Súper97, Gasoil)
  const RAW_SEED_STATIONS = [
    // --- DISTRITO CAPITAL ---
    ['E.S. 0105','Distrito Capital','Caracas','El Recreo','E/S Chacaíto','Av. Casanova con Plaza Chacaíto',10.4910,-66.8685,'RED',22,34,true,false,false],
    ['E.S. 0107','Distrito Capital','Caracas','El Recreo','E/S Sabana Grande','Av. Solano López, Sabana Grande',10.4945,-66.8768,'YELLOW',9,14,true,true,false],
    ['E.S. 0108','Distrito Capital','Caracas','La Candelaria','E/S Parque Carabobo','Av. Universidad, La Candelaria',10.5038,-66.9042,'YELLOW',11,16,true,false,true],
    ['E.S. 0109','Distrito Capital','Caracas','San Bernardino','E/S San Bernardino','Av. Vollmer, San Bernardino',10.5112,-66.8981,'GREEN',3,5,true,true,false],
    ['E.S. 0110','Distrito Capital','Caracas','El Paraíso','E/S La India · El Paraíso','Av. Páez, El Paraíso',10.4841,-66.9367,'GREEN',4,6,true,false,true],
    ['E.S. 0111','Distrito Capital','Caracas','Sucre (Catia)','E/S Pérez Bonalde · Catia','Av. Sucre, Catia',10.5135,-66.9442,'RED',18,28,true,false,true],
    ['E.S. 0112','Distrito Capital','Caracas','El Valle','E/S Los Próceres','Av. Intercomunal de El Valle',10.4561,-66.9052,'YELLOW',8,13,true,false,true],
    ['E.S. 0113','Distrito Capital','Caracas','Caricuao','E/S Caricuao UD-5','Av. Principal de Caricuao',10.4328,-66.9794,'GREEN',3,5,true,false,true],
    ['E.S. 0114','Distrito Capital','Caracas','El Junquito','E/S El Junquito Km 12','Carretera El Junquito Km 12',10.4648,-67.0390,'GREEN',2,4,true,false,true],
    ['E.S. 0115','Distrito Capital','Caracas','Antímano','E/S Antímano Industrial','Av. Intercomunal de Antímano',10.4654,-66.9822,'YELLOW',9,15,true,false,true],

    // --- MIRANDA ---
    ['E.S. 0101','Miranda','Caracas (Baruta)','Nuestra Señora del Rosario','E/S Las Mercedes','Av. Principal de Las Mercedes',10.4806,-66.8594,'GREEN',2,4,true,true,true],
    ['E.S. 0102','Miranda','Caracas (Chacao)','Chacao','E/S Altamira Norte','Av. San Juan Bosco, Altamira',10.4998,-66.8490,'YELLOW',9,14,true,true,true],
    ['E.S. 0103','Miranda','Caracas (Chacao)','Chacao','E/S La Castellana','Av. Blandín, La Castellana',10.4963,-66.8548,'GREEN',3,5,true,true,true],
    ['E.S. 0104','Miranda','Caracas (Chacao)','Chacao','E/S Los Palos Grandes','Av. Francisco de Miranda, LPG',10.4959,-66.8419,'GREEN',1,3,true,true,false],
    ['E.S. 0106','Miranda','Caracas (Chacao)','Chacao','E/S El Rosal','Av. Venezuela, Urb. El Rosal',10.4892,-66.8620,'GREEN',4,6,true,true,true],
    ['E.S. 0116','Miranda','Caracas (Sucre)','Leoncio Martínez','E/S Los Dos Caminos','Av. Rómulo Gallegos, Los Dos Caminos',10.4962,-66.8318,'GREEN',3,5,true,true,true],
    ['E.S. 0117','Miranda','Caracas (Baruta)','El Cafetal','E/S El Cafetal','Av. Principal de El Cafetal',10.4678,-66.8322,'GREEN',2,4,true,true,false],
    ['E.S. 0118','Miranda','Caracas (El Hatillo)','Santa Rosalía de Palermo','E/S La Lagunita · El Hatillo','Av. Principal de La Lagunita',10.4242,-66.8260,'GREEN',1,3,true,true,false],
    ['E.S. 0119','Miranda','Los Teques','Los Teques','E/S El Tambor · Los Teques','Av. Víctor Baptista, Los Teques',10.3445,-67.0432,'YELLOW',10,15,true,false,true],
    ['E.S. 0120','Miranda','San Antonio de los Altos','San Antonio','E/S San Antonio · Panamericana','Carretera Panamericana Km 14',10.3772,-66.9562,'GREEN',4,6,true,true,true],
    ['E.S. 0121','Miranda','Guarenas','Guarenas','E/S Guarenas Intercomunal','Av. Intercomunal Guarenas-Guatire',10.4702,-66.6122,'YELLOW',11,17,true,false,true],
    ['E.S. 0122','Miranda','Guatire','Guatire','E/S Castillejo · Guatire','Av. Intercomunal, Urb. Castillejo',10.4754,-66.5418,'GREEN',3,5,true,false,true],
    ['E.S. 0123','Miranda','Charallave','Charallave','E/S Charallave Sur','Av. Bolívar, Valles del Tuy',10.2421,-66.8576,'GREEN',4,6,true,false,true],
    ['E.S. 0124','Miranda','Ocumare del Tuy','Ocumare del Tuy','E/S Ocumare Centro','Av. Ribas, Ocumare del Tuy',10.1180,-66.7745,'YELLOW',8,12,true,false,true],
    ['E.S. 0125','Miranda','Higuerote','Higuerote','E/S Higuerote Barlovento','Av. Andrés Eloy Blanco, Higuerote',10.4832,-66.1030,'GREEN',2,3,true,false,true],

    // --- LA GUAIRA ---
    ['E.S. 0130','La Guaira','Catia La Mar','Catia La Mar','E/S Catia La Mar','Av. El Ejército, Catia La Mar',10.6022,-67.0315,'GREEN',3,5,true,false,true],
    ['E.S. 0131','La Guaira','Maiquetía','Maiquetía','E/S Aeropuerto Maiquetía','Av. Carlos Soublette, Maiquetía',10.5994,-66.9602,'GREEN',2,4,true,true,true],
    ['E.S. 0132','La Guaira','Caraballeda','Caraballeda','E/S Caribe · Caraballeda','Av. La Costanera, Caraballeda',10.6145,-66.8501,'GREEN',1,3,true,true,false],

    // --- CARABOBO ---
    ['E.S. 0205','Carabobo','Valencia (Naguanagua)','Naguanagua','E/S Naguanagua Centro','Av. Universidad 450, Naguanagua',10.2584,-68.0061,'GREEN',3,5,true,true,true],
    ['E.S. 0206','Carabobo','Valencia','San José','E/S El Viñedo','Av. Bolívar Norte, El Viñedo',10.2144,-68.0085,'YELLOW',11,18,true,true,false],
    ['E.S. 0207','Carabobo','San Diego','San Diego','E/S San Diego Industrial','Av. Don Julio Centeno, San Diego',10.2442,-67.9571,'GREEN',2,4,true,false,true],
    ['E.S. 0208','Carabobo','Valencia','Santa Rosa','E/S Michelena Sur','Av. Michelena, Zona Industrial',10.1680,-67.9912,'YELLOW',9,14,true,false,true],
    ['E.S. 0209','Carabobo','Puerto Cabello','Juan José Flores','E/S Puerto Cabello · La Sorpresa','Av. La Paz, Puerto Cabello',10.4644,-68.0124,'GREEN',3,5,true,false,true],
    ['E.S. 0212','Carabobo','Guacara','Guacara','E/S Guacara Autopista','Autopista Regional del Centro Km 142',10.2281,-67.8772,'GREEN',4,6,true,false,true],
    ['E.S. 0213','Carabobo','Tocuyito','Tocuyito','E/S Campo de Carabobo','Autopista José Antonio Páez, Tocuyito',10.1112,-68.0655,'GREEN',2,4,true,false,true],

    // --- ARAGUA ---
    ['E.S. 0210','Aragua','Maracay','Las Delicias','E/S Las Delicias','Av. Las Delicias, Maracay',10.2756,-67.5758,'GREEN',3,6,true,true,true],
    ['E.S. 0211','Aragua','Maracay','Madre María de San José','E/S Parque Aragua','Av. Bolívar Este, Parque Aragua',10.2471,-67.5882,'YELLOW',10,15,true,false,true],
    ['E.S. 0214','Aragua','Turmero','Turmero','E/S La Encrucijada','Av. Intercomunal Turmero-Cagua',10.2202,-67.4728,'GREEN',4,6,true,false,true],
    ['E.S. 0215','Aragua','La Victoria','Juan Vicente Bolívar','E/S La Victoria Centro','Av. Victoria, La Victoria',10.2275,-67.3314,'GREEN',3,5,true,false,true],
    ['E.S. 0216','Aragua','Cagua','Cagua','E/S Cagua Industrial','Carretera Nacional Cagua-Villa de Cura',10.1863,-67.4590,'YELLOW',8,13,true,false,true],
    ['E.S. 0217','Aragua','Colonia Tovar','Tovar','E/S La Colonia Tovar','Entrada Principal, Colonia Tovar',10.4061,-67.2855,'GREEN',1,2,true,false,false],

    // --- ANZOÁTEGUI ---
    ['E.S. 0309','Anzoátegui','Lechería','El Morro','E/S Lechería Plaza','Av. Principal de Lechería',10.1932,-64.6939,'GREEN',1,3,true,true,true],
    ['E.S. 0310','Anzoátegui','Puerto La Cruz','Pozuelos','E/S Venecia · PLC','Av. Municipal, Puerto La Cruz',10.2127,-64.6401,'YELLOW',11,16,true,false,false],
    ['E.S. 0311','Anzoátegui','Barcelona','San Cristóbal','E/S Nueva Barcelona','Av. Costanera, Nueva Barcelona',10.1490,-64.6922,'GREEN',3,5,true,true,true],
    ['E.S. 0312','Anzoátegui','El Tigre','Edmundo Barrios','E/S El Tigre Centro','Av. Francisco de Miranda, El Tigre',8.8875,-64.2528,'GREEN',4,6,true,false,true],
    ['E.S. 0313','Anzoátegui','Anaco','Anaco','E/S Anaco Gas','Av. Mérida, Anaco',9.4388,-64.4728,'GREEN',2,4,true,false,true],
    ['E.S. 0314','Anzoátegui','Puerto Píritu','Puerto Píritu','E/S Puerto Píritu Troncal 9','Troncal 9, Puerto Píritu',10.0588,-65.0410,'GREEN',2,4,true,false,true],

    // --- ZULIA ---
    ['E.S. 0401','Zulia','Maracaibo','Olegario Villalobos','E/S Bella Vista','Av. 4 Bella Vista con Calle 72',10.6657,-71.6061,'GREEN',3,5,true,true,true],
    ['E.S. 0402','Zulia','Maracaibo','Coquivacoa','E/S La Lago · 5 de Julio','Calle 77 con Av. 3Y, Maracaibo',10.6719,-71.6012,'RED',19,30,true,false,false],
    ['E.S. 0403','Zulia','Maracaibo','Juana de Ávila','E/S Delicias Norte','Av. 15 Delicias, Maracaibo',10.6920,-71.6215,'GREEN',4,6,true,true,true],
    ['E.S. 0404','Zulia','San Francisco','San Francisco','E/S La Coromoto · San Francisco','Av. 5 San Francisco, Zulia',10.5698,-71.6378,'YELLOW',10,15,true,false,true],
    ['E.S. 0405','Zulia','Cabimas','Ambrosio','E/S Cabimas Intercomunal','Av. Intercomunal, Cabimas',10.3990,-71.4480,'GREEN',3,5,true,false,true],
    ['E.S. 0406','Zulia','Ciudad Ojeda','Alonso de Ojeda','E/S Ciudad Ojeda Centro','Av. Bolívar, Ciudad Ojeda',10.1965,-71.3082,'GREEN',2,4,true,false,true],
    ['E.S. 0407','Zulia','Machiques','Libertad','E/S Machiques de Perijá','Troncal 6, Machiques',10.0644,-72.5518,'YELLOW',7,12,true,false,true],

    // --- LARA ---
    ['E.S. 0501','Lara','Barquisimeto','Santa Rosa','E/S Del Este · Av. Lara','Av. Lara con Av. Los Leones',10.0686,-69.2889,'GREEN',2,4,true,true,true],
    ['E.S. 0502','Lara','Cabudare','Cabudare','E/S Cabudare Centro','Av. Intercomunal Barquisimeto-Cabudare',10.0329,-69.2614,'YELLOW',8,12,true,false,true],
    ['E.S. 0503','Lara','Barquisimeto','Concepción','E/S Centro · Av. Venezuela','Av. Venezuela con Calle 25',10.0677,-69.3228,'GREEN',4,6,true,false,true],
    ['E.S. 0504','Lara','Carora','Trinidad Samuel','E/S Carora Lara-Zulia','Av. Francisco de Miranda, Carora',10.1755,-70.0828,'GREEN',2,4,true,false,true],
    ['E.S. 0505','Lara','Quíbor','Juan Bautista Rodríguez','E/S Quíbor Valle','Av. Pedro León Torres, Quíbor',9.9288,-69.6202,'GREEN',2,3,true,false,true],
    ['E.S. 0506','Lara','El Tocuyo','Bolívar','E/S El Tocuyo','Av. Fraternidad, El Tocuyo',9.7865,-69.7931,'GREEN',1,3,true,false,true],

    // --- MÉRIDA ---
    ['E.S. 0601','Mérida','Mérida','Mariano Picón Salas','E/S Las Américas Mérida','Av. Las Américas, Mérida',8.5979,-71.1586,'GREEN',4,6,true,false,false],
    ['E.S. 0602','Mérida','Ejido','Matriz','E/S Ejido Centenario','Av. Centenario, Ejido',8.5468,-71.2408,'YELLOW',9,14,true,false,true],
    ['E.S. 0603','Mérida','El Vigía','Rómulo Gallegos','E/S El Vigía Panamericana','Av. Bolívar, El Vigía',8.6136,-71.6528,'GREEN',3,5,true,false,true],
    ['E.S. 0604','Mérida','Tovar','Tovar','E/S Tovar Mocotíes','Carrera 4, Tovar, Mérida',8.3315,-71.7580,'GREEN',2,4,true,false,true],

    // --- TÁCHIRA ---
    ['E.S. 0701','Táchira','San Cristóbal','Pedro María Morantes','E/S Barrio Obrero','Carrera 21, Barrio Obrero',7.7714,-72.2261,'RED',26,40,false,false,true],
    ['E.S. 0702','Táchira','San Cristóbal','San Juan Bautista','E/S Quinimarí · Av. España','Av. España, San Cristóbal',7.7689,-72.2091,'YELLOW',12,18,true,true,false],
    ['E.S. 0703','Táchira','Táriba','Táriba','E/S Táriba · Cárdenas','Av. 1, Táriba, Táchira',7.8190,-72.2236,'GREEN',4,6,true,false,true],
    ['E.S. 0704','Táchira','San Antonio del Táchira','San Antonio','E/S Frontera · San Antonio','Av. Venezuela, San Antonio del Táchira',7.8145,-72.4430,'YELLOW',10,16,true,false,true],
    ['E.S. 0705','Táchira','La Grita','La Grita','E/S La Grita Jáuregui','Entrada Principal, La Grita',8.1332,-71.9841,'GREEN',2,4,true,false,true],

    // --- NUEVA ESPARTA (MARGARITA) ---
    ['E.S. 0801','Nueva Esparta','Porlamar / Pampatar','Maneiro','E/S Costa Azul · Porlamar','Av. Jóvito Villalba, Pampatar',10.9794,-63.8169,'GREEN',1,2,true,true,true],
    ['E.S. 0802','Nueva Esparta','Porlamar','Mariño','E/S Av. 4 de Mayo','Av. 4 de Mayo, Porlamar',10.9598,-63.8492,'GREEN',3,5,true,true,false],
    ['E.S. 0803','Nueva Esparta','Juan Griego','Marcano','E/S Juan Griego Norte','Av. Jesús Rafael Leandro, Juan Griego',11.0815,-63.9658,'GREEN',2,4,true,false,true],

    // --- BOLÍVAR ---
    ['E.S. 0901','Bolívar','Puerto Ordaz','Universidad','E/S Alta Vista · Puerto Ordaz','Av. Guayana, Alta Vista',8.2974,-62.7262,'GREEN',3,5,true,true,true],
    ['E.S. 0902','Bolívar','San Félix','Dalla Costa','E/S San Félix · Chirica','Av. Manuel Piar, San Félix',8.3482,-62.6512,'YELLOW',11,16,true,false,true],
    ['E.S. 0903','Bolívar','Ciudad Bolívar','Vista Hermosa','E/S Paseo Meneses','Av. Jesús Soto, Ciudad Bolívar',8.1222,-63.5497,'GREEN',4,6,true,false,true],
    ['E.S. 0904','Bolívar','Upata','Upata','E/S Upata Piar','Troncal 10, Upata, Bolívar',8.0085,-62.3988,'GREEN',2,4,true,false,true],
    ['E.S. 0905','Bolívar','Santa Elena de Uairén','Gran Sabana','E/S Frontera Gran Sabana','Troncal 10, Santa Elena de Uairén',4.6022,-61.1102,'YELLOW',9,15,true,false,true],

    // --- FALCÓN ---
    ['E.S. 1001','Falcón','Punto Fijo','Carirubana','E/S Puerta Maraven · Punto Fijo','Av. Ollarvides, Punto Fijo',11.6918,-70.1995,'GREEN',2,4,true,true,true],
    ['E.S. 1002','Falcón','Coro','San Antonio','E/S Independencia · Coro','Av. Independencia, Coro',11.4045,-69.6734,'GREEN',3,5,true,false,true],
    ['E.S. 1003','Falcón','Tucacas','Tucacas','E/S Morrocoy · Tucacas','Carretera Morón-Coro, Tucacas',10.7905,-68.3256,'GREEN',2,3,true,false,true],
    ['E.S. 1004','Falcón','Chichiriviche','Chichiriviche','E/S Chichiriviche','Av. Principal, Chichiriviche',10.9288,-68.2725,'GREEN',1,2,true,false,false],

    // --- MONAGAS ---
    ['E.S. 1101','Monagas','Maturín','Alto de los Godos','E/S Tipuro · Maturín','Av. Alirio Ugarte Pelayo, Maturín',9.7720,-63.1688,'GREEN',3,5,true,true,true],
    ['E.S. 1102','Monagas','Maturín','San Simón','E/S Av. Bolívar Maturín','Av. Bolívar, Maturín',9.7457,-63.1832,'YELLOW',9,14,true,false,true],
    ['E.S. 1103','Monagas','Punta de Mata','Punta de Mata','E/S Punta de Mata','Av. Bolívar, Punta de Mata',9.6922,-63.6115,'GREEN',2,4,true,false,true],

    // --- SUCRE ---
    ['E.S. 1201','Sucre','Cumaná','Altagracia','E/S Perimetral Cumaná','Av. Perimetral, Cumaná',10.4631,-64.1775,'GREEN',3,5,true,false,true],
    ['E.S. 1202','Sucre','Carúpano','Santa Catalina','E/S Carúpano Centro','Av. Independencia, Carúpano',10.6678,-63.2585,'YELLOW',8,12,true,false,true],
    ['E.S. 1203','Sucre','Güiria','Güiria','E/S Paria · Güiria','Av. Bolívar, Güiria',10.5781,-62.2981,'GREEN',2,4,true,false,true],

    // --- BARINAS ---
    ['E.S. 1301','Barinas','Barinas','Alto Barinas','E/S Alto Barinas','Av. Francia, Alto Barinas',8.6226,-70.2368,'GREEN',3,5,true,true,true],
    ['E.S. 1302','Barinas','Barinas','El Carmen','E/S Av. 23 de Enero','Av. 23 de Enero, Barinas',8.6312,-70.2075,'YELLOW',10,15,true,false,true],
    ['E.S. 1303','Barinas','Socopó','Ticoporo','E/S Socopó Troncal 5','Troncal 5, Socopó, Barinas',8.2335,-70.8220,'GREEN',2,4,true,false,true],

    // --- PORTUGUESA ---
    ['E.S. 1401','Portuguesa','Acarigua / Araure','Acarigua','E/S Las Lágrimas · Acarigua','Av. Eduardo Chollet, Acarigua',9.5597,-69.2019,'GREEN',2,4,true,false,true],
    ['E.S. 1402','Portuguesa','Guanare','Guanare','E/S Coromoto · Guanare','Av. Unda, Guanare',9.0418,-69.7421,'GREEN',3,5,true,false,true],
    ['E.S. 1403','Portuguesa','Turén','Villa Bruzual','E/S Turén Agrícola','Av. Peñalver, Villa Bruzual',9.3328,-69.1211,'GREEN',2,4,true,false,true],

    // --- TRUJILLO ---
    ['E.S. 1501','Trujillo','Valera','Mercedes Díaz','E/S La Plata · Valera','Av. Bolívar, Valera',9.3189,-70.6036,'GREEN',3,5,true,false,true],
    ['E.S. 1502','Trujillo','Trujillo','Cristóbal Mendoza','E/S Trujillo Capital','Av. Laudelino Mejías, Trujillo',9.3665,-70.4368,'GREEN',2,4,true,false,true],
    ['E.S. 1503','Trujillo','Boconó','Boconó','E/S Boconó Jardín','Av. Carlos José Miliani, Boconó',9.2539,-70.2511,'GREEN',2,3,true,false,true],

    // --- YARACUY ---
    ['E.S. 1601','Yaracuy','San Felipe','San Felipe','E/S Independencia · San Felipe','Av. Libertador, San Felipe',10.3399,-68.7425,'GREEN',2,4,true,false,true],
    ['E.S. 1602','Yaracuy','Yaritagua','Peña','E/S Yaritagua Autopista','Autopista Cimarrón Andresote, Yaritagua',10.0802,-69.1268,'GREEN',3,5,true,false,true],
    ['E.S. 1603','Yaracuy','Chivacoa','Bruzual','E/S Chivacoa Centro','Av. 9, Chivacoa',10.1602,-68.8942,'GREEN',2,3,true,false,true],

    // --- GUÁRICO ---
    ['E.S. 1701','Guárico','San Juan de los Morros','San Juan','E/S Los Morros','Av. Bolívar, San Juan de los Morros',9.9115,-67.3538,'GREEN',3,5,true,false,true],
    ['E.S. 1702','Guárico','Calabozo','Calabozo','E/S Calabozo Centro','Carrera 12, Calabozo',8.9242,-67.4293,'YELLOW',8,13,true,false,true],
    ['E.S. 1703','Guárico','Valle de la Pascua','Valle de la Pascua','E/S Valle de la Pascua','Av. Rómulo Gallegos, Valle de la Pascua',9.2155,-66.0073,'GREEN',3,5,true,false,true],
    ['E.S. 1704','Guárico','Zaraza','Zaraza','E/S Zaraza Llano','Av. Principal, Zaraza',9.3490,-65.3245,'GREEN',2,4,true,false,true],

    // --- APURE ---
    ['E.S. 1801','Apure','San Fernando de Apure','San Fernando','E/S Puente María Nieves','Av. Carabobo, San Fernando de Apure',7.8878,-67.4724,'YELLOW',9,14,true,false,true],
    ['E.S. 1802','Apure','Guasdualito','Guasdualito','E/S Guasdualito Frontera','Carrera Bolívar, Guasdualito',7.2424,-70.7324,'RED',16,25,true,false,true],
    ['E.S. 1803','Apure','Achaguas','Achaguas','E/S Achaguas','Av. Principal, Achaguas',7.7785,-68.2215,'GREEN',2,4,true,false,true],

    // --- COJEDES ---
    ['E.S. 1901','Cojedes','San Carlos','San Carlos de Austria','E/S San Carlos · Cojedes','Av. Bolívar, San Carlos',9.6612,-68.5827,'GREEN',2,4,true,false,true],
    ['E.S. 1902','Cojedes','Tinaquillo','Tinaquillo','E/S Tinaquillo Troncal 5','Troncal 5, Tinaquillo',9.9186,-68.3047,'GREEN',3,5,true,false,true],

    // --- DELTA AMACURO ---
    ['E.S. 2001','Delta Amacuro','Tucupita','San José','E/S Tucupita · Paseo Manamo','Calle Petión, Tucupita',9.0581,-62.0500,'GREEN',3,5,true,false,true],
    ['E.S. 2002','Delta Amacuro','Tucupita','Leonardo Ruiz Pineda','E/S La Horqueta · Delta','Vía La Horqueta, Tucupita',9.0820,-62.0185,'GREEN',2,4,true,false,true],

    // --- AMAZONAS ---
    ['E.S. 2101','Amazonas','Puerto Ayacucho','Fernando Girón Tovar','E/S Orinoco · Puerto Ayacucho','Av. Orinoco, Puerto Ayacucho',5.6639,-67.6236,'YELLOW',10,16,true,false,true],
    ['E.S. 2102','Amazonas','Puerto Ayacucho','Luis Alberto Gómez','E/S Atures Sur','Av. 23 de Enero, Puerto Ayacucho',5.6490,-67.6115,'GREEN',4,6,true,false,true]
  ];

  // Construye objeto estación completo con datos bancarios, pagos y semáforo
  function makeStationObj(row, idx) {
    const [code, stName, city, parish, name, address, lat, lng, traffic, cars, waitMin, g91, super97, gasoil] = row;
    const banks = [
      ['0102 · Banco de Venezuela', '0102', `0102-0552-21-0000${String(187400 + idx).padStart(6,'0')}`],
      ['0134 · Banesco', '0134', `0134-0341-19-3411${String(29300 + idx).padStart(6,'0')}`],
      ['0105 · Banco Mercantil', '0105', `0105-0082-44-1082${String(4500 + idx).padStart(6,'0')}`]
    ];
    const b = banks[idx % banks.length];
    const slug = code.replace(/[^0-9]/g, '') || String(1000 + idx);
    return {
      code,
      state: stName,
      city,
      parish: parish || city,
      name,
      address: address || `${parish || city}, ${stName}`,
      lat: Number(lat),
      lng: Number(lng),
      rif: `J-${40100000 + idx * 137}-${idx % 9}`,
      bank: b[0],
      bankCode: b[1],
      accountNumber: b[2],
      account: b[2],
      phone: `041${(idx % 4) + 2}-${String(1870000 + idx * 431).slice(0, 7)}`,
      holder: `${name} PDV, C.A.`,
      zelleEmail: `pagos.es${slug}@siete.ve`,
      zelle: `pagos.es${slug}@siete.ve`,
      zelleHolder: 'Siete Energy Services LLC',
      binanceId: String(482910000 + idx),
      usdtTrc20: `TVe${slug}x7mQ2kP4nR8wL3sD9cF5aH6jK7sP`,
      is24h: true,
      hasDiscount: idx % 2 === 0,
      kioskActive: true,
      pumps: idx % 3 === 0 ? [1,2,3,4,5,6,7,8] : [1,2,3,4,5,6],
      traffic: traffic || 'GREEN',
      carsInQueue: typeof cars === 'number' ? cars : 3,
      waitMin: typeof waitMin === 'number' ? waitMin : 5,
      g91: g91 !== false,
      super97: super97 === true,
      gasoil: gasoil !== false,
      source: 'SIETE_BASE',
      updatedAt: `Hace ${(idx % 6) + 1} min`
    };
  }

  const SIETE_STATIONS_CATALOG = RAW_SEED_STATIONS.map((r, i) => makeStationObj(r, i));

  // Tipos oficiales de combustible PDVSA en Venezuela (2 gasolinas separadas + Gasoil)
  const FUEL_CATALOG = [
    { name: 'Gasolina 91',      short: '91 Oct.',  priceUsd: 0.50, key: 'g91' },
    { name: 'Súper Premium 97', short: 'Súper 97', priceUsd: 1.00, key: 'super97' },
    { name: 'Gasoil',           short: 'Gasoil',   priceUsd: 0.50, key: 'gasoil' }
  ];

  function getFuelPriceUsd(fuelType) {
    const f = FUEL_CATALOG.find(x => x.name === fuelType);
    return f ? f.priceUsd : 0.50;
  }

  // Metadatos del Semáforo (Verde / Amarillo / Rojo)
  const TRAFFIC_META = {
    GREEN: {
      key: 'GREEN', label: 'Sin cola', shortLabel: 'Disponible',
      dot: '#10B981', glow: 'rgba(16, 185, 129, 0.55)',
      bg: '#ECFDF5', border: '#A7F3D0', text: '#047857',
      defaultCars: 2, defaultWait: 4
    },
    YELLOW: {
      key: 'YELLOW', label: 'Cola moderada', shortLabel: 'Moderada',
      dot: '#F59E0B', glow: 'rgba(245, 158, 11, 0.55)',
      bg: '#FFFBEB', border: '#FDE68A', text: '#B45309',
      defaultCars: 10, defaultWait: 15
    },
    RED: {
      key: 'RED', label: 'Cola larga / Limitada', shortLabel: 'Cola alta',
      dot: '#EF4444', glow: 'rgba(239, 68, 68, 0.6)',
      bg: '#FEF2F2', border: '#FECACA', text: '#B91C1C',
      defaultCars: 22, defaultWait: 35
    }
  };

  function getTrafficMeta(status) {
    return TRAFFIC_META[status] || TRAFFIC_META.GREEN;
  }

  function renderTrafficLightHtml(status, compact = false) {
    const s = (status || 'GREEN').toUpperCase();
    const dotSize = compact ? 'w-2.5 h-2.5' : 'w-3 h-3';
    const pad = compact ? 'px-1.5 py-1 gap-1' : 'px-2 py-1.5 gap-1.5';
    const light = (key, color, glow) => {
      const on = s === key;
      return `<span class="${dotSize} rounded-full inline-block transition-all" style="background:${on ? color : 'rgba(255,255,255,0.16)'};box-shadow:${on ? '0 0 8px ' + glow : 'none'};"></span>`;
    };
    return `
      <span class="inline-flex items-center ${pad} rounded-full bg-[#1A1625] border border-white/15 shrink-0" title="Semáforo: ${getTrafficMeta(s).label}">
        ${light('RED', '#EF4444', 'rgba(239,68,68,0.9)')}
        ${light('YELLOW', '#F59E0B', 'rgba(245,158,11,0.9)')}
        ${light('GREEN', '#10B981', 'rgba(16,185,129,0.9)')}
      </span>
    `;
  }

  function googleMapsTrafficUrl(st) {
    return `https://www.google.com/maps/@${st.lat},${st.lng},17z/data=!5m1!1e1`;
  }

  function googleMapsDirectionsUrl(st) {
    return `https://www.google.com/maps/dir/?api=1&destination=${st.lat},${st.lng}&travelmode=driving`;
  }

  function distanceKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  // Resuelve Estado / Ciudad-Pueblo / Parroquia más cercana para estaciones reales de OpenStreetMap sin tags completos
  function resolveLocationForCoords(lat, lng, tags) {
    const rawState = (tags['addr:state'] || tags['is_in:state'] || '').trim();
    const rawCity  = (tags['addr:city'] || tags['addr:town'] || tags['addr:village'] || tags['is_in:city'] || '').trim();
    const rawParish = (tags['addr:suburb'] || tags['addr:neighbourhood'] || tags['addr:parish'] || tags['addr:district'] || '').trim();

    // Buscar nuestra estación semilla más cercana para inferir Estado/Ciudad/Parroquia real si falta el tag
    let bestSeed = SIETE_STATIONS_CATALOG[0];
    let bestD = Infinity;
    for (let i = 0; i < RAW_SEED_STATIONS.length; i++) {
      const r = RAW_SEED_STATIONS[i];
      const d = distanceKm(lat, lng, r[6], r[7]);
      if (d < bestD) { bestD = d; bestSeed = r; }
    }

    let state = rawState;
    if (!state) {
      let bestSt = VE_STATES_META[0], bestSd = Infinity;
      for (const s of VE_STATES_META) {
        const d = distanceKm(lat, lng, s.lat, s.lng);
        if (d < bestSd) { bestSd = d; bestSt = s; }
      }
      state = bestD < 65 ? bestSeed[1] : bestSt.name;
    } else {
      // Normalizar nombre de estado
      const norm = state.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const match = VE_STATES_META.find(s => norm.includes(s.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')));
      if (match) state = match.name;
      else if (norm.includes('vargas')) state = 'La Guaira';
      else if (norm.includes('capital') || norm.includes('federal')) state = 'Distrito Capital';
    }

    const city = rawCity || (bestD < 35 ? bestSeed[2] : (VE_STATES_META.find(s => s.name === state)?.capital || state));
    const parish = rawParish || (bestD < 15 ? bestSeed[3] : `Parroquia ${city}`);
    return { state, city, parish };
  }

  // ===========================================================================
  // CARGADOR REAL DE +1.200 ESTACIONES DE SERVICIO DE VENEZUELA (OPENSTREETMAP)
  // ===========================================================================
  const OSM_CACHE_KEY = 'siete_ve_osm_stations_v1';
  const liveState = { loadedAll: false, loading: false, totalOsm: 0 };

  function mergeOsmElements(elements) {
    const existingCoords = SIETE_STATIONS_CATALOG.map(s => [s.lat, s.lng]);
    let added = 0;
    const baseCount = SIETE_STATIONS_CATALOG.length;

    elements.forEach((el, i) => {
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      if (typeof lat !== 'number' || typeof lng !== 'number') return;
      // Filtro rápido de caja geográfica de Venezuela
      if (lat < 0.6 || lat > 12.3 || lng < -73.4 || lng > -59.7) return;

      // Evitar duplicados muy cercanos (< 140m) con nuestra base semilla
      let dup = false;
      for (let j = 0; j < existingCoords.length; j++) {
        if (Math.abs(existingCoords[j][0] - lat) < 0.0013 && Math.abs(existingCoords[j][1] - lng) < 0.0013) {
          dup = true; break;
        }
      }
      if (dup) return;

      const tags = el.tags || {};
      const loc = resolveLocationForCoords(lat, lng, tags);
      const rawName = (tags.name || tags.brand || tags.operator || '').trim();
      const name = rawName
        ? (/^(e\/s|estaci|pdv|bomba)/i.test(rawName) ? rawName : `E/S ${rawName}`)
        : `E/S PDV ${loc.parish} #${(el.id % 90) + 10}`;
      const street = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' ');
      const address = street ? `${street}, ${loc.parish}, ${loc.city}` : `${loc.parish}, ${loc.city}, ${loc.state}`;

      // Estado determinístico inicial del semáforo por ID (editable en vivo por cualquier usuario/operador)
      const h = Math.abs(Number(el.id || i));
      const mod = h % 10;
      const traffic = mod < 6 ? 'GREEN' : mod < 9 ? 'YELLOW' : 'RED';
      const cars = traffic === 'GREEN' ? (h % 4) + 1 : traffic === 'YELLOW' ? (h % 7) + 6 : (h % 14) + 15;
      const waitMin = traffic === 'GREEN' ? cars + 2 : traffic === 'YELLOW' ? cars + 5 : cars + 10;
      const isMajorCity = /caracas|valencia|maracay|maracaibo|lecher|barquisimeto|porlamar|puerto ordaz|matur/i.test(loc.city);
      const super97 = isMajorCity && (h % 3 === 0);
      const gasoil = (h % 4 !== 0);

      const code = `E.S. ${String(3000 + added).padStart(4, '0')}`;
      const obj = makeStationObj([code, loc.state, loc.city, loc.parish, name, address, lat, lng, traffic, cars, waitMin, true, super97, gasoil], baseCount + added);
      obj.source = 'OSM_VE';
      SIETE_STATIONS_CATALOG.push(obj);
      existingCoords.push([lat, lng]);
      added++;
    });

    applyStationOverrides(SIETE_STATIONS_CATALOG, loadLocalOverrides());
    liveState.totalOsm = added;
    liveState.loadedAll = true;
    return added;
  }

  // Cargar caché previa de +1.200 estaciones al iniciar si ya se descargó
  try {
    const cached = JSON.parse(localStorage.getItem(OSM_CACHE_KEY) || 'null');
    if (cached && Array.isArray(cached.elements) && (Date.now() - (cached.ts || 0)) < 86400000 * 3) {
      mergeOsmElements(cached.elements);
    }
  } catch {}

  async function loadAllVenezuelaStationsLive(onProgress) {
    if (liveState.loading) return { ok: false, count: SIETE_STATIONS_CATALOG.length };
    if (liveState.loadedAll && SIETE_STATIONS_CATALOG.length > 300) {
      return { ok: true, count: SIETE_STATIONS_CATALOG.length, cached: true };
    }
    liveState.loading = true;
    if (typeof onProgress === 'function') onProgress('Consultando registro nacional (+1.200 E/S en Venezuela)...');

    const query = `[out:json][timeout:35];(node["amenity"="fuel"](0.6,-73.4,12.3,-59.7);way["amenity"="fuel"](0.6,-73.4,12.3,-59.7););out center tags;`;
    const endpoints = [
      'https://overpass-api.de/api/interpreter',
      'https://overpass.kumi.systems/api/interpreter'
    ];

    for (const url of endpoints) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: 'data=' + encodeURIComponent(query)
        });
        if (!res.ok) continue;
        const data = await res.json();
        if (data && Array.isArray(data.elements) && data.elements.length > 50) {
          // Guardar compacto en localStorage para próximas aperturas instantáneas
          const slim = data.elements.map(e => ({
            id: e.id,
            lat: e.lat ?? e.center?.lat,
            lon: e.lon ?? e.center?.lon,
            tags: e.tags ? {
              name: e.tags.name, brand: e.tags.brand, operator: e.tags.operator,
              'addr:state': e.tags['addr:state'], 'addr:city': e.tags['addr:city'],
              'addr:town': e.tags['addr:town'], 'addr:village': e.tags['addr:village'],
              'addr:suburb': e.tags['addr:suburb'], 'addr:neighbourhood': e.tags['addr:neighbourhood'],
              'addr:street': e.tags['addr:street']
            } : {}
          }));
          try { localStorage.setItem(OSM_CACHE_KEY, JSON.stringify({ ts: Date.now(), elements: slim })); } catch {}
          const added = mergeOsmElements(slim);
          liveState.loading = false;
          return { ok: true, added, count: SIETE_STATIONS_CATALOG.length };
        }
      } catch {}
    }

    liveState.loading = false;
    return { ok: false, count: SIETE_STATIONS_CATALOG.length };
  }

  // Persistencia local + sincronización con /api/stations
  const STORAGE_KEY = 'siete_station_overrides_v1';

  function loadLocalOverrides() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; } catch { return {}; }
  }

  function applyStationOverrides(stations, overrides) {
    if (!overrides || typeof overrides !== 'object') return;
    stations.forEach(st => {
      const ov = overrides[st.code];
      if (!ov) return;
      if (ov.traffic) st.traffic = ov.traffic;
      if (typeof ov.carsInQueue === 'number') st.carsInQueue = ov.carsInQueue;
      if (typeof ov.waitMin === 'number') st.waitMin = ov.waitMin;
      if (typeof ov.super97 === 'boolean') st.super97 = ov.super97;
      if (typeof ov.g91 === 'boolean') st.g91 = ov.g91;
      if (typeof ov.gasoil === 'boolean') st.gasoil = ov.gasoil;
      if (ov.updatedAt) st.updatedAt = `Actualizado ${ov.updatedAt}`;
      if (ov.updatedBy) st.updatedBy = ov.updatedBy;
    });
  }

  function saveStationOverride(stations, payload) {
    const local = loadLocalOverrides();
    const now = new Date().toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' });
    local[payload.code] = { ...payload, updatedAt: now };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(local)); } catch {}
    applyStationOverrides(stations, local);
    fetch('/api/stations/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(() => {});
  }

  async function syncStationsFromServer(stations) {
    applyStationOverrides(stations, loadLocalOverrides());
    try {
      const res = await fetch('/api/stations', { cache: 'no-store' });
      if (!res.ok) return false;
      const data = await res.json();
      if (data && data.overrides) {
        applyStationOverrides(stations, data.overrides);
        return true;
      }
    } catch {}
    return false;
  }

  // Mapa interactivo Google Maps con MarkerCluster (soporta 1.500+ estaciones sin lag)
  function mountGoogleTrafficMap(containerId, stations, selectedCode, layerType, onSelectFn) {
    const el = document.getElementById(containerId);
    if (!el || typeof global.L === 'undefined') return null;

    if (el._sieteMap) {
      try { el._sieteMap.remove(); } catch {}
      el._sieteMap = null;
    }

    const sel = stations.find(s => s.code === selectedCode) || stations[0];
    const center = sel ? [sel.lat, sel.lng] : [8.0, -66.5];
    const map = global.L.map(el, { zoomControl: true, attributionControl: false }).setView(center, 6);
    el._sieteMap = map;

    const lyrs = layerType === 'SAT' ? 'y' : 'm';
    global.L.tileLayer(`https://mt1.google.com/vt/lyrs=${lyrs}&x={x}&y={y}&z={z}&hl=es`, {
      maxZoom: 19,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
    }).addTo(map);

    const useCluster = typeof global.L.markerClusterGroup === 'function' && stations.length > 25;
    const layerGroup = useCluster
      ? global.L.markerClusterGroup({
          maxClusterRadius: 48,
          disableClusteringAtZoom: 13,
          iconCreateFunction: (cluster) => {
            const count = cluster.getChildCount();
            return global.L.divIcon({
              html: `<div style="background:#2A0845;color:#E6D35C;border:2.5px solid #E6D35C;border-radius:999px;width:36px;height:36px;display:flex;align-items:center;justify-content:center;font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;font-size:12px;box-shadow:0 4px 14px rgba(42,8,69,0.45);">${count}</div>`,
              className: '',
              iconSize: [36, 36]
            });
          }
        })
      : global.L.layerGroup();

    const bounds = [];
    stations.forEach(st => {
      const tm = getTrafficMeta(st.traffic);
      const isSel = st.code === selectedCode;
      const compactPin = stations.length > 60 && !isSel;
      const iconHtml = compactPin
        ? `<div style="width:16px;height:16px;border-radius:50%;background:${tm.dot};border:2.5px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.4);transform:translate(-50%,-50%);cursor:pointer;" title="${st.name} (${tm.label} · ${st.waitMin}m)"></div>`
        : `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);cursor:pointer;">
            <div style="background:${isSel ? '#2A0845' : '#FFFFFF'};color:${isSel ? '#E6D35C' : '#1A1625'};border:2px solid ${tm.dot};border-radius:999px;padding:3px 9px;font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.28);display:flex;align-items:center;gap:5px;">
              <span style="width:9px;height:9px;border-radius:50%;background:${tm.dot};box-shadow:0 0 8px ${tm.glow};display:inline-block;"></span>
              <span>${st.name.replace(/^E\/S\s*/i, '').slice(0, 22)}</span>
              <span style="opacity:0.8;font-size:10px;">${st.waitMin}m</span>
            </div>
            <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid ${tm.dot};margin-top:-1px;"></div>
          </div>`;

      const icon = global.L.divIcon({ className: '', html: iconHtml, iconSize: [0, 0], iconAnchor: [0, 0] });
      const marker = global.L.marker([st.lat, st.lng], { icon });
      marker.on('click', () => { if (typeof onSelectFn === 'function') onSelectFn(st.code); });
      layerGroup.addLayer(marker);
      bounds.push([st.lat, st.lng]);
    });

    layerGroup.addTo(map);
    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 15);
    }
    setTimeout(() => { try { map.invalidateSize(); } catch {} }, 120);
    return map;
  }

  global.SIETE_STATIONS = {
    catalog: SIETE_STATIONS_CATALOG,
    VE_STATES_META,
    FUEL_CATALOG,
    getFuelPriceUsd,
    TRAFFIC_META,
    getTrafficMeta,
    renderTrafficLightHtml,
    googleMapsTrafficUrl,
    googleMapsDirectionsUrl,
    distanceKm,
    liveState,
    loadAllVenezuelaStationsLive,
    applyStationOverrides,
    saveStationOverride,
    syncStationsFromServer,
    mountGoogleTrafficMap
  };
})(window);
