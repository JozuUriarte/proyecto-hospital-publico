--
-- PostgreSQL database dump
--

\restrict XXAhvGPce0Y1UhC9H9Juvbdu1bIbeFepGpxaG3sfuXn1qXdtFIabsz5zhtQTlzk

-- Dumped from database version 18.4
-- Dumped by pg_dump version 18.4

-- Started on 2026-06-07 18:11:28

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;

SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 280 (class 1255 OID 35527)
-- Name: despachar_receta_completa(integer, integer, integer, integer); Type: PROCEDURE; Schema: public; Owner: postgres
--

CREATE PROCEDURE public.despachar_receta_completa(IN p_id_consulta integer, IN p_id_farmaceutico integer, IN p_id_medicamento integer, IN p_cantidad integer)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_stock_actual INT;
    v_id_despacho INT;
BEGIN
    SELECT stock_actual INTO v_stock_actual FROM medicamentos WHERE id_medicamento = p_id_medicamento;
    
    IF v_stock_actual < p_cantidad THEN
        RAISE EXCEPTION 'ERROR INVENTARIO: Stock insuficiente. Disponible: %, Solicitado: %', v_stock_actual, p_cantidad;
    END IF;

    SELECT id_despacho INTO v_id_despacho FROM recetas_despachadas WHERE id_consulta = p_id_consulta LIMIT 1;
    
    IF v_id_despacho IS NULL THEN
        INSERT INTO recetas_despachadas (id_consulta, id_farmaceutico, fecha_despacho)
        VALUES (p_id_consulta, p_id_farmaceutico, CURRENT_TIMESTAMP)
        RETURNING id_despacho INTO v_id_despacho;
    END IF;

    INSERT INTO detalle_receta (id_despacho, id_medicamento, cantidad_entregada)
    VALUES (v_id_despacho, p_id_medicamento, p_cantidad);

    UPDATE medicamentos 
    SET stock_actual = stock_actual - p_cantidad 
    WHERE id_medicamento = p_id_medicamento;

    RAISE NOTICE 'DESPACHO COMPLETADO: % unidades descontadas.', p_cantidad;
END;
$$;


ALTER PROCEDURE public.despachar_receta_completa(IN p_id_consulta integer, IN p_id_farmaceutico integer, IN p_id_medicamento integer, IN p_cantidad integer) OWNER TO postgres;

--
-- TOC entry 282 (class 1255 OID 35537)
-- Name: programar_cita_medica(integer, integer, date); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.programar_cita_medica(p_id_paciente integer, p_id_medico integer, p_fecha_cita date) RETURNS character varying
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_dia_semana_texto VARCHAR(15);
    v_id_turno INT;
    v_proxima_ficha INT;
    v_hora_reserva TIME;
    v_sigla_esp VARCHAR(10);
    v_codigo_ficha VARCHAR(20);
BEGIN
    -- Obtener el día de la semana en español
    SELECT 
        CASE EXTRACT(ISODOW FROM p_fecha_cita)
            WHEN 1 THEN 'LUNES'
            WHEN 2 THEN 'MARTES'
            WHEN 3 THEN 'MIERCOLES'
            WHEN 4 THEN 'JUEVES'
            WHEN 5 THEN 'VIERNES'
            WHEN 6 THEN 'SABADO'
            WHEN 7 THEN 'DOMINGO'
        END INTO v_dia_semana_texto;

    -- Verificar turno del médico y extraer las 3 primeras letras de la especialidad
    SELECT t.id_turno, t.hora_entrada, UPPER(SUBSTRING(esp.nombre_especialidad FROM 1 FOR 3))
    INTO v_id_turno, v_hora_reserva, v_sigla_esp
    FROM turnos_medicos t
    JOIN medicos m ON t.id_medico = m.id_medico
    JOIN especialidades esp ON m.id_especialidad = esp.id_especialidad
    WHERE t.id_medico = p_id_medico AND t.dia_semana = v_dia_semana_texto
    LIMIT 1;

    IF v_id_turno IS NULL THEN
        RAISE EXCEPTION 'ERROR: El médico solicitado no atiende los días %.', v_dia_semana_texto;
    END IF;

    -- Calcular el número correlativo diario
    SELECT COALESCE(MAX(nro_ficha), 0) + 1 INTO v_proxima_ficha
    FROM citas_medicas
    WHERE id_turno = v_id_turno AND fecha = p_fecha_cita;

    IF v_proxima_ficha > 20 THEN
        RAISE EXCEPTION 'ERROR: Se han agotado las fichas para este médico el día %.', p_fecha_cita;
    END IF;

    -- Calcular hora aproximada (15 minutos por ficha)
    v_hora_reserva := v_hora_reserva + ( (v_proxima_ficha - 1) * INTERVAL '15 minutes' );

    -- Formatear código alfanumérico elegante (ej. PED-001)
    v_codigo_ficha := v_sigla_esp || '-' || LPAD(v_proxima_ficha::TEXT, 3, '0');

    -- Insertar la cita
    INSERT INTO citas_medicas (id_paciente, id_turno, fecha, hora_reserva, estado, nro_ficha)
    VALUES (p_id_paciente, v_id_turno, p_fecha_cita, v_hora_reserva, 'PENDIENTE', v_proxima_ficha);

    RETURN v_codigo_ficha;
END;
$$;


ALTER FUNCTION public.programar_cita_medica(p_id_paciente integer, p_id_medico integer, p_fecha_cita date) OWNER TO postgres;

--
-- TOC entry 279 (class 1255 OID 35526)
-- Name: registrar_consulta_medica(integer, text, text); Type: PROCEDURE; Schema: public; Owner: postgres
--

CREATE PROCEDURE public.registrar_consulta_medica(IN p_id_cita integer, IN p_diagnostico text, IN p_tratamiento text)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id_historial INT;
    v_id_paciente INT;
BEGIN
    -- Obtener el paciente a través de la cita
    SELECT id_paciente INTO v_id_paciente FROM citas_medicas WHERE id_cita = p_id_cita;
    
    -- Obtener el historial clínico del paciente
    SELECT id_historial INTO v_id_historial FROM historiales_clinicos WHERE id_paciente = v_id_paciente;

    -- 1. Insertar la consulta médica (Corregido 'treatment' a 'tratamiento')
    INSERT INTO consultas (id_historial, id_cita, fecha, diagnostico, tratamiento)
    VALUES (v_id_historial, p_id_cita, CURRENT_DATE, p_diagnostico, p_tratamiento);

    -- 2. Actualizar el estado de la cita a ATENDIDO
    UPDATE citas_medicas 
    SET estado = 'ATENDIDO' 
    WHERE id_cita = p_id_cita;

    RAISE NOTICE 'CONSULTA REGISTRADA: Cita % procesada con éxito.', p_id_cita;
END;
$$;


ALTER PROCEDURE public.registrar_consulta_medica(IN p_id_cita integer, IN p_diagnostico text, IN p_tratamiento text) OWNER TO postgres;

--
-- TOC entry 281 (class 1255 OID 35525)
-- Name: registrar_paciente_completo(character varying, character varying, character varying, date, character varying, character varying, character varying, character varying, character varying); Type: PROCEDURE; Schema: public; Owner: postgres
--

CREATE PROCEDURE public.registrar_paciente_completo(IN p_nombre character varying, IN p_apellido character varying, IN p_ci character varying, IN p_fecha_nacimiento date, IN p_telefono character varying, IN p_direccion character varying, IN p_codigo_asegurado character varying, IN p_username character varying, IN p_password_plain character varying)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id_usuario INT := NULL;
    v_id_paciente INT;
    v_id_rol_paciente INT;
    v_ci_existe INT;
BEGIN
    -- Validar si el CI ya existe
    SELECT COUNT(*) INTO v_ci_existe FROM pacientes WHERE ci = p_ci;
    IF v_ci_existe > 0 THEN
        RAISE EXCEPTION 'ERROR: El documento de identidad (CI) % ya está registrado.', p_ci;
    END IF;

    -- Crear usuario para App Móvil si se proporcionan datos
    IF p_username IS NOT NULL AND p_username <> '' THEN
        SELECT id_rol INTO v_id_rol_paciente FROM roles WHERE nombre_rol = 'PACIENTE' LIMIT 1;
        
        INSERT INTO usuarios (username, password_hash, id_rol, estado)
        VALUES (p_username, p_password_plain, v_id_rol_paciente, 'ACTIVO')
        RETURNING id_usuario INTO v_id_usuario;
    END IF;

    -- Insertar Paciente
    INSERT INTO pacientes (id_usuario, nombre, apellido, ci, fecha_nacimiento, telefono, direccion, codigo_asegurado)
    VALUES (v_id_usuario, p_nombre, p_apellido, p_ci, p_fecha_nacimiento, p_telefono, p_direccion, p_codigo_asegurado)
    RETURNING id_paciente INTO v_id_paciente;

    -- Crear Historial Clínico Automático
    INSERT INTO historiales_clinicos (id_paciente, fecha_creacion)
    VALUES (v_id_paciente, CURRENT_DATE);

    RAISE NOTICE 'REGISTRO EXITOSO: Paciente ID % con Historial Clínico creado.', v_id_paciente;
END;
$$;


ALTER PROCEDURE public.registrar_paciente_completo(IN p_nombre character varying, IN p_apellido character varying, IN p_ci character varying, IN p_fecha_nacimiento date, IN p_telefono character varying, IN p_direccion character varying, IN p_codigo_asegurado character varying, IN p_username character varying, IN p_password_plain character varying) OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 244 (class 1259 OID 35349)
-- Name: citas_medicas; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.citas_medicas (
    id_cita integer NOT NULL,
    id_paciente integer NOT NULL,
    id_turno integer NOT NULL,
    fecha date NOT NULL,
    hora_reserva time without time zone NOT NULL,
    estado character varying(20) DEFAULT 'PENDIENTE'::character varying,
    nro_ficha integer NOT NULL
);


ALTER TABLE public.citas_medicas OWNER TO postgres;

--
-- TOC entry 243 (class 1259 OID 35348)
-- Name: citas_medicas_id_cita_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.citas_medicas_id_cita_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.citas_medicas_id_cita_seq OWNER TO postgres;

--
-- TOC entry 5334 (class 0 OID 0)
-- Dependencies: 243
-- Name: citas_medicas_id_cita_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.citas_medicas_id_cita_seq OWNED BY public.citas_medicas.id_cita;


--
-- TOC entry 246 (class 1259 OID 35373)
-- Name: consultas; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.consultas (
    id_consulta integer NOT NULL,
    id_historial integer NOT NULL,
    id_cita integer NOT NULL,
    fecha date DEFAULT CURRENT_DATE,
    diagnostico text NOT NULL,
    tratamiento text NOT NULL
);


ALTER TABLE public.consultas OWNER TO postgres;

--
-- TOC entry 245 (class 1259 OID 35372)
-- Name: consultas_id_consulta_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.consultas_id_consulta_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.consultas_id_consulta_seq OWNER TO postgres;

--
-- TOC entry 5337 (class 0 OID 0)
-- Dependencies: 245
-- Name: consultas_id_consulta_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.consultas_id_consulta_seq OWNED BY public.consultas.id_consulta;


--
-- TOC entry 230 (class 1259 OID 35211)
-- Name: consultorios; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.consultorios (
    id_consultorio integer NOT NULL,
    numero_sala character varying(10) NOT NULL,
    bloque_piso character varying(50) NOT NULL,
    tipo_sala character varying(50) DEFAULT 'CONSULTA EXTERNA'::character varying
);


ALTER TABLE public.consultorios OWNER TO postgres;

--
-- TOC entry 229 (class 1259 OID 35210)
-- Name: consultorios_id_consultorio_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.consultorios_id_consultorio_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.consultorios_id_consultorio_seq OWNER TO postgres;

--
-- TOC entry 5340 (class 0 OID 0)
-- Dependencies: 229
-- Name: consultorios_id_consultorio_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.consultorios_id_consultorio_seq OWNED BY public.consultorios.id_consultorio;


--
-- TOC entry 256 (class 1259 OID 35475)
-- Name: detalle_receta; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.detalle_receta (
    id_detalle integer NOT NULL,
    id_despacho integer NOT NULL,
    id_medicamento integer NOT NULL,
    cantidad_entregada integer NOT NULL,
    CONSTRAINT detalle_receta_cantidad_entregada_check CHECK ((cantidad_entregada > 0))
);


ALTER TABLE public.detalle_receta OWNER TO postgres;

--
-- TOC entry 255 (class 1259 OID 35474)
-- Name: detalle_receta_id_detalle_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.detalle_receta_id_detalle_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.detalle_receta_id_detalle_seq OWNER TO postgres;

--
-- TOC entry 5343 (class 0 OID 0)
-- Dependencies: 255
-- Name: detalle_receta_id_detalle_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.detalle_receta_id_detalle_seq OWNED BY public.detalle_receta.id_detalle;


--
-- TOC entry 258 (class 1259 OID 35497)
-- Name: emergencias; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.emergencias (
    id_emergencia integer NOT NULL,
    id_paciente integer,
    id_personal integer NOT NULL,
    nivel_urgencia character varying(20) NOT NULL,
    fecha_ingreso timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    estado_paciente text NOT NULL
);


ALTER TABLE public.emergencias OWNER TO postgres;

--
-- TOC entry 257 (class 1259 OID 35496)
-- Name: emergencias_id_emergencia_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.emergencias_id_emergencia_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.emergencias_id_emergencia_seq OWNER TO postgres;

--
-- TOC entry 5346 (class 0 OID 0)
-- Dependencies: 257
-- Name: emergencias_id_emergencia_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.emergencias_id_emergencia_seq OWNED BY public.emergencias.id_emergencia;


--
-- TOC entry 222 (class 1259 OID 34792)
-- Name: emergencies; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.emergencies (
    id_emergencia integer NOT NULL,
    id_paciente integer,
    id_personal integer NOT NULL,
    nivel_urgencia character varying(20) NOT NULL,
    fecha_ingreso timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    estado_paciente character varying(100) NOT NULL
);


ALTER TABLE public.emergencies OWNER TO postgres;

--
-- TOC entry 221 (class 1259 OID 34791)
-- Name: emergencies_id_emergencia_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.emergencies_id_emergencia_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.emergencies_id_emergencia_seq OWNER TO postgres;

--
-- TOC entry 5349 (class 0 OID 0)
-- Dependencies: 221
-- Name: emergencies_id_emergencia_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.emergencies_id_emergencia_seq OWNED BY public.emergencies.id_emergencia;


--
-- TOC entry 262 (class 1259 OID 35544)
-- Name: enfermeros; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.enfermeros (
    id_enfermero integer NOT NULL,
    id_usuario integer NOT NULL,
    ci character varying(20) NOT NULL,
    nombre character varying(50) NOT NULL,
    apellido character varying(50) NOT NULL,
    telefono character varying(20),
    turno_habitual character varying(10) DEFAULT 'MAÑANA'::character varying
);


ALTER TABLE public.enfermeros OWNER TO postgres;

--
-- TOC entry 261 (class 1259 OID 35543)
-- Name: enfermeros_id_enfermero_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.enfermeros_id_enfermero_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.enfermeros_id_enfermero_seq OWNER TO postgres;

--
-- TOC entry 5352 (class 0 OID 0)
-- Dependencies: 261
-- Name: enfermeros_id_enfermero_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.enfermeros_id_enfermero_seq OWNED BY public.enfermeros.id_enfermero;


--
-- TOC entry 228 (class 1259 OID 35198)
-- Name: especialidades; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.especialidades (
    id_especialidad integer NOT NULL,
    nombre_especialidad character varying(50) NOT NULL,
    descripcion text
);


ALTER TABLE public.especialidades OWNER TO postgres;

--
-- TOC entry 227 (class 1259 OID 35197)
-- Name: especialidades_id_especialidad_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.especialidades_id_especialidad_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.especialidades_id_especialidad_seq OWNER TO postgres;

--
-- TOC entry 5355 (class 0 OID 0)
-- Dependencies: 227
-- Name: especialidades_id_especialidad_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.especialidades_id_especialidad_seq OWNED BY public.especialidades.id_especialidad;


--
-- TOC entry 234 (class 1259 OID 35249)
-- Name: farmaceuticos; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.farmaceuticos (
    id_farmaceutico integer NOT NULL,
    id_usuario integer NOT NULL,
    ci character varying(20) NOT NULL,
    nombre character varying(50) NOT NULL,
    apellido character varying(50) NOT NULL,
    telefono character varying(20)
);


ALTER TABLE public.farmaceuticos OWNER TO postgres;

--
-- TOC entry 233 (class 1259 OID 35248)
-- Name: farmaceuticos_id_farmaceutico_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.farmaceuticos_id_farmaceutico_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.farmaceuticos_id_farmaceutico_seq OWNER TO postgres;

--
-- TOC entry 5358 (class 0 OID 0)
-- Dependencies: 233
-- Name: farmaceuticos_id_farmaceutico_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.farmaceuticos_id_farmaceutico_seq OWNED BY public.farmaceuticos.id_farmaceutico;


--
-- TOC entry 242 (class 1259 OID 35332)
-- Name: historiales_clinicos; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.historiales_clinicos (
    id_historial integer NOT NULL,
    id_paciente integer NOT NULL,
    fecha_creacion date DEFAULT CURRENT_DATE
);


ALTER TABLE public.historiales_clinicos OWNER TO postgres;

--
-- TOC entry 241 (class 1259 OID 35331)
-- Name: historiales_clinicos_id_historial_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.historiales_clinicos_id_historial_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.historiales_clinicos_id_historial_seq OWNER TO postgres;

--
-- TOC entry 5361 (class 0 OID 0)
-- Dependencies: 241
-- Name: historiales_clinicos_id_historial_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.historiales_clinicos_id_historial_seq OWNED BY public.historiales_clinicos.id_historial;


--
-- TOC entry 252 (class 1259 OID 35439)
-- Name: medicamentos; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.medicamentos (
    id_medicamento integer NOT NULL,
    nombre_comercial character varying(100) NOT NULL,
    componente character varying(100) NOT NULL,
    stock_actual integer NOT NULL,
    stock_minimo integer DEFAULT 5 NOT NULL,
    fecha_vencimiento date NOT NULL,
    CONSTRAINT medicamentos_stock_actual_check CHECK ((stock_actual >= 0))
);


ALTER TABLE public.medicamentos OWNER TO postgres;

--
-- TOC entry 251 (class 1259 OID 35438)
-- Name: medicamentos_id_medicamento_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.medicamentos_id_medicamento_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.medicamentos_id_medicamento_seq OWNER TO postgres;

--
-- TOC entry 5364 (class 0 OID 0)
-- Dependencies: 251
-- Name: medicamentos_id_medicamento_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.medicamentos_id_medicamento_seq OWNED BY public.medicamentos.id_medicamento;


--
-- TOC entry 232 (class 1259 OID 35224)
-- Name: medicos; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.medicos (
    id_medico integer NOT NULL,
    id_usuario integer NOT NULL,
    ci character varying(20) NOT NULL,
    nombre character varying(50) NOT NULL,
    apellido character varying(50) NOT NULL,
    id_especialidad integer NOT NULL,
    telefono character varying(20),
    correo character varying(100)
);


ALTER TABLE public.medicos OWNER TO postgres;

--
-- TOC entry 231 (class 1259 OID 35223)
-- Name: medicos_id_medico_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.medicos_id_medico_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.medicos_id_medico_seq OWNER TO postgres;

--
-- TOC entry 5367 (class 0 OID 0)
-- Dependencies: 231
-- Name: medicos_id_medico_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.medicos_id_medico_seq OWNED BY public.medicos.id_medico;


--
-- TOC entry 250 (class 1259 OID 35414)
-- Name: ordenes_laboratorio; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ordenes_laboratorio (
    id_orden integer NOT NULL,
    id_consulta integer NOT NULL,
    id_servicio integer NOT NULL,
    fecha_solicitud date DEFAULT CURRENT_DATE,
    resultado_informe text DEFAULT 'PENDIENTE'::text,
    estado_examen character varying(20) DEFAULT 'SOLICITADO'::character varying
);


ALTER TABLE public.ordenes_laboratorio OWNER TO postgres;

--
-- TOC entry 249 (class 1259 OID 35413)
-- Name: ordenes_laboratorio_id_orden_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.ordenes_laboratorio_id_orden_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.ordenes_laboratorio_id_orden_seq OWNER TO postgres;

--
-- TOC entry 5370 (class 0 OID 0)
-- Dependencies: 249
-- Name: ordenes_laboratorio_id_orden_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.ordenes_laboratorio_id_orden_seq OWNED BY public.ordenes_laboratorio.id_orden;


--
-- TOC entry 240 (class 1259 OID 35311)
-- Name: pacientes; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.pacientes (
    id_paciente integer NOT NULL,
    id_usuario integer,
    nombre character varying(50) NOT NULL,
    apellido character varying(50) NOT NULL,
    ci character varying(20) NOT NULL,
    fecha_nacimiento date NOT NULL,
    telefono character varying(20),
    direccion character varying(150),
    codigo_asegurado character varying(30)
);


ALTER TABLE public.pacientes OWNER TO postgres;

--
-- TOC entry 239 (class 1259 OID 35310)
-- Name: pacientes_id_paciente_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.pacientes_id_paciente_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.pacientes_id_paciente_seq OWNER TO postgres;

--
-- TOC entry 5373 (class 0 OID 0)
-- Dependencies: 239
-- Name: pacientes_id_paciente_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.pacientes_id_paciente_seq OWNED BY public.pacientes.id_paciente;


--
-- TOC entry 220 (class 1259 OID 34211)
-- Name: personal_administrative; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.personal_administrative (
    id_personal integer NOT NULL,
    id_usuario integer NOT NULL,
    ci character varying(20) NOT NULL,
    nombre character varying(50) NOT NULL,
    apellido character varying(50) NOT NULL,
    cargo character varying(50) NOT NULL
);


ALTER TABLE public.personal_administrative OWNER TO postgres;

--
-- TOC entry 219 (class 1259 OID 34210)
-- Name: personal_administrative_id_personal_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.personal_administrative_id_personal_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.personal_administrative_id_personal_seq OWNER TO postgres;

--
-- TOC entry 5376 (class 0 OID 0)
-- Dependencies: 219
-- Name: personal_administrative_id_personal_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.personal_administrative_id_personal_seq OWNED BY public.personal_administrative.id_personal;


--
-- TOC entry 236 (class 1259 OID 35268)
-- Name: personal_administrativo; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.personal_administrativo (
    id_personal integer NOT NULL,
    id_usuario integer NOT NULL,
    ci character varying(20) NOT NULL,
    nombre character varying(50) NOT NULL,
    apellido character varying(50) NOT NULL,
    cargo character varying(50) NOT NULL
);


ALTER TABLE public.personal_administrativo OWNER TO postgres;

--
-- TOC entry 235 (class 1259 OID 35267)
-- Name: personal_administrativo_id_personal_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.personal_administrativo_id_personal_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.personal_administrativo_id_personal_seq OWNER TO postgres;

--
-- TOC entry 5379 (class 0 OID 0)
-- Dependencies: 235
-- Name: personal_administrativo_id_personal_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.personal_administrativo_id_personal_seq OWNED BY public.personal_administrativo.id_personal;


--
-- TOC entry 266 (class 1259 OID 35589)
-- Name: procedimientos_enfermeria; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.procedimientos_enfermeria (
    id_procedimiento integer NOT NULL,
    id_consulta integer NOT NULL,
    id_enfermero integer NOT NULL,
    tipo_procedimiento character varying(30) NOT NULL,
    descripcion text NOT NULL,
    fecha_ejecucion timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.procedimientos_enfermeria OWNER TO postgres;

--
-- TOC entry 265 (class 1259 OID 35588)
-- Name: procedimientos_enfermeria_id_procedimiento_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.procedimientos_enfermeria_id_procedimiento_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.procedimientos_enfermeria_id_procedimiento_seq OWNER TO postgres;

--
-- TOC entry 5382 (class 0 OID 0)
-- Dependencies: 265
-- Name: procedimientos_enfermeria_id_procedimiento_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.procedimientos_enfermeria_id_procedimiento_seq OWNED BY public.procedimientos_enfermeria.id_procedimiento;


--
-- TOC entry 254 (class 1259 OID 35454)
-- Name: recetas_despachadas; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.recetas_despachadas (
    id_despacho integer NOT NULL,
    id_consulta integer NOT NULL,
    id_farmaceutico integer NOT NULL,
    fecha_despacho timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.recetas_despachadas OWNER TO postgres;

--
-- TOC entry 253 (class 1259 OID 35453)
-- Name: recetas_despachadas_id_despacho_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.recetas_despachadas_id_despacho_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.recetas_despachadas_id_despacho_seq OWNER TO postgres;

--
-- TOC entry 5385 (class 0 OID 0)
-- Dependencies: 253
-- Name: recetas_despachadas_id_despacho_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.recetas_despachadas_id_despacho_seq OWNED BY public.recetas_despachadas.id_despacho;


--
-- TOC entry 224 (class 1259 OID 35168)
-- Name: roles; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.roles (
    id_rol integer NOT NULL,
    nombre_rol character varying(50) NOT NULL,
    descripcion character varying(255)
);


ALTER TABLE public.roles OWNER TO postgres;

--
-- TOC entry 223 (class 1259 OID 35167)
-- Name: roles_id_rol_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.roles_id_rol_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.roles_id_rol_seq OWNER TO postgres;

--
-- TOC entry 5388 (class 0 OID 0)
-- Dependencies: 223
-- Name: roles_id_rol_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.roles_id_rol_seq OWNED BY public.roles.id_rol;


--
-- TOC entry 248 (class 1259 OID 35400)
-- Name: servicios_laboratorio; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.servicios_laboratorio (
    id_servicio integer NOT NULL,
    nombre_servicio character varying(100) NOT NULL,
    costo_bolivianos numeric(6,2) NOT NULL,
    requisitos text
);


ALTER TABLE public.servicios_laboratorio OWNER TO postgres;

--
-- TOC entry 247 (class 1259 OID 35399)
-- Name: servicios_laboratorio_id_servicio_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.servicios_laboratorio_id_servicio_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.servicios_laboratorio_id_servicio_seq OWNER TO postgres;

--
-- TOC entry 5391 (class 0 OID 0)
-- Dependencies: 247
-- Name: servicios_laboratorio_id_servicio_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.servicios_laboratorio_id_servicio_seq OWNED BY public.servicios_laboratorio.id_servicio;


--
-- TOC entry 264 (class 1259 OID 35564)
-- Name: signos_vitales; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.signos_vitales (
    id_signo integer NOT NULL,
    id_cita integer NOT NULL,
    id_enfermero integer NOT NULL,
    presion_arterial character varying(10),
    temperatura numeric(4,1),
    frecuencia_cardiaca integer,
    saturacion_oxigeno integer,
    peso_kg numeric(5,2),
    talla_cm numeric(5,2),
    observacion text,
    fecha_registro timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.signos_vitales OWNER TO postgres;

--
-- TOC entry 263 (class 1259 OID 35563)
-- Name: signos_vitales_id_signo_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.signos_vitales_id_signo_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.signos_vitales_id_signo_seq OWNER TO postgres;

--
-- TOC entry 5394 (class 0 OID 0)
-- Dependencies: 263
-- Name: signos_vitales_id_signo_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.signos_vitales_id_signo_seq OWNED BY public.signos_vitales.id_signo;


--
-- TOC entry 238 (class 1259 OID 35288)
-- Name: turnos_medicos; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.turnos_medicos (
    id_turno integer NOT NULL,
    id_medico integer NOT NULL,
    id_consultorio integer NOT NULL,
    dia_semana character varying(15) NOT NULL,
    hora_entrada time without time zone NOT NULL,
    hora_salida time without time zone NOT NULL
);


ALTER TABLE public.turnos_medicos OWNER TO postgres;

--
-- TOC entry 237 (class 1259 OID 35287)
-- Name: turnos_medicos_id_turno_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.turnos_medicos_id_turno_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.turnos_medicos_id_turno_seq OWNER TO postgres;

--
-- TOC entry 5397 (class 0 OID 0)
-- Dependencies: 237
-- Name: turnos_medicos_id_turno_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.turnos_medicos_id_turno_seq OWNED BY public.turnos_medicos.id_turno;


--
-- TOC entry 226 (class 1259 OID 35179)
-- Name: usuarios; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.usuarios (
    id_usuario integer NOT NULL,
    username character varying(50) NOT NULL,
    password_hash character varying(255) NOT NULL,
    id_rol integer NOT NULL,
    estado character varying(15) DEFAULT 'ACTIVO'::character varying
);


ALTER TABLE public.usuarios OWNER TO postgres;

--
-- TOC entry 225 (class 1259 OID 35178)
-- Name: usuarios_id_usuario_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.usuarios_id_usuario_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.usuarios_id_usuario_seq OWNER TO postgres;

--
-- TOC entry 5400 (class 0 OID 0)
-- Dependencies: 225
-- Name: usuarios_id_usuario_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.usuarios_id_usuario_seq OWNED BY public.usuarios.id_usuario;


--
-- TOC entry 260 (class 1259 OID 35538)
-- Name: vista_agenda_diaria; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW public.vista_agenda_diaria AS
 SELECT c.id_cita,
    ((upper(SUBSTRING(esp.nombre_especialidad FROM 1 FOR 3)) || '-'::text) || lpad((c.nro_ficha)::text, 3, '0'::text)) AS codigo_ficha,
    c.fecha,
    c.hora_reserva,
    c.estado AS estado_cita,
    p.id_paciente,
    p.ci AS ci_paciente,
    (((p.nombre)::text || ' '::text) || (p.apellido)::text) AS nombre_paciente,
    (((m.nombre)::text || ' '::text) || (m.apellido)::text) AS nombre_medico,
    esp.nombre_especialidad,
    con.numero_sala
   FROM (((((public.citas_medicas c
     JOIN public.pacientes p ON ((c.id_paciente = p.id_paciente)))
     JOIN public.turnos_medicos t ON ((c.id_turno = t.id_turno)))
     JOIN public.medicos m ON ((t.id_medico = m.id_medico)))
     JOIN public.especialidades esp ON ((m.id_especialidad = esp.id_especialidad)))
     JOIN public.consultorios con ON ((t.id_consultorio = con.id_consultorio)));


ALTER VIEW public.vista_agenda_diaria OWNER TO postgres;

--
-- TOC entry 259 (class 1259 OID 35533)
-- Name: vista_alertas_medicamentos; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW public.vista_alertas_medicamentos AS
 SELECT id_medicamento,
    nombre_comercial,
    componente,
    stock_actual,
    stock_minimo,
    fecha_vencimiento,
        CASE
            WHEN (stock_actual = 0) THEN 'CRÍTICO: SIN STOCK'::text
            WHEN (stock_actual <= stock_minimo) THEN 'ADVERTENCIA: STOCK BAJO'::text
            ELSE 'STOCK CORRECTO'::text
        END AS estado_inventario
   FROM public.medicamentos;


ALTER VIEW public.vista_alertas_medicamentos OWNER TO postgres;

--
-- TOC entry 267 (class 1259 OID 35613)
-- Name: vista_cola_enfermeria; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW public.vista_cola_enfermeria AS
 SELECT cm.id_cita,
    cm.fecha,
    cm.hora_reserva,
    (((p.nombre)::text || ' '::text) || (p.apellido)::text) AS nombre_paciente,
    p.ci AS ci_paciente,
    (((m.nombre)::text || ' '::text) || (m.apellido)::text) AS nombre_medico,
    esp.nombre_especialidad,
    con.numero_sala,
    cm.estado,
        CASE
            WHEN (sv.id_signo IS NOT NULL) THEN 'COMPLETADO'::text
            ELSE 'PENDIENTE'::text
        END AS estado_signos
   FROM ((((((public.citas_medicas cm
     JOIN public.pacientes p ON ((cm.id_paciente = p.id_paciente)))
     JOIN public.turnos_medicos tm ON ((cm.id_turno = tm.id_turno)))
     JOIN public.medicos m ON ((tm.id_medico = m.id_medico)))
     JOIN public.especialidades esp ON ((m.id_especialidad = esp.id_especialidad)))
     JOIN public.consultorios con ON ((tm.id_consultorio = con.id_consultorio)))
     LEFT JOIN public.signos_vitales sv ON ((cm.id_cita = sv.id_cita)))
  WHERE ((cm.estado)::text = 'PENDIENTE'::text)
  ORDER BY cm.hora_reserva;


ALTER VIEW public.vista_cola_enfermeria OWNER TO postgres;

--
-- TOC entry 5001 (class 2604 OID 35352)
-- Name: citas_medicas id_cita; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.citas_medicas ALTER COLUMN id_cita SET DEFAULT nextval('public.citas_medicas_id_cita_seq'::regclass);


--
-- TOC entry 5003 (class 2604 OID 35376)
-- Name: consultas id_consulta; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.consultas ALTER COLUMN id_consulta SET DEFAULT nextval('public.consultas_id_consulta_seq'::regclass);


--
-- TOC entry 4992 (class 2604 OID 35214)
-- Name: consultorios id_consultorio; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.consultorios ALTER COLUMN id_consultorio SET DEFAULT nextval('public.consultorios_id_consultorio_seq'::regclass);


--
-- TOC entry 5014 (class 2604 OID 35478)
-- Name: detalle_receta id_detalle; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.detalle_receta ALTER COLUMN id_detalle SET DEFAULT nextval('public.detalle_receta_id_detalle_seq'::regclass);


--
-- TOC entry 5015 (class 2604 OID 35500)
-- Name: emergencias id_emergencia; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.emergencias ALTER COLUMN id_emergencia SET DEFAULT nextval('public.emergencias_id_emergencia_seq'::regclass);


--
-- TOC entry 4986 (class 2604 OID 34795)
-- Name: emergencies id_emergencia; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.emergencies ALTER COLUMN id_emergencia SET DEFAULT nextval('public.emergencies_id_emergencia_seq'::regclass);


--
-- TOC entry 5017 (class 2604 OID 35547)
-- Name: enfermeros id_enfermero; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enfermeros ALTER COLUMN id_enfermero SET DEFAULT nextval('public.enfermeros_id_enfermero_seq'::regclass);


--
-- TOC entry 4991 (class 2604 OID 35201)
-- Name: especialidades id_especialidad; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.especialidades ALTER COLUMN id_especialidad SET DEFAULT nextval('public.especialidades_id_especialidad_seq'::regclass);


--
-- TOC entry 4995 (class 2604 OID 35252)
-- Name: farmaceuticos id_farmaceutico; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.farmaceuticos ALTER COLUMN id_farmaceutico SET DEFAULT nextval('public.farmaceuticos_id_farmaceutico_seq'::regclass);


--
-- TOC entry 4999 (class 2604 OID 35335)
-- Name: historiales_clinicos id_historial; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.historiales_clinicos ALTER COLUMN id_historial SET DEFAULT nextval('public.historiales_clinicos_id_historial_seq'::regclass);


--
-- TOC entry 5010 (class 2604 OID 35442)
-- Name: medicamentos id_medicamento; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.medicamentos ALTER COLUMN id_medicamento SET DEFAULT nextval('public.medicamentos_id_medicamento_seq'::regclass);


--
-- TOC entry 4994 (class 2604 OID 35227)
-- Name: medicos id_medico; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.medicos ALTER COLUMN id_medico SET DEFAULT nextval('public.medicos_id_medico_seq'::regclass);


--
-- TOC entry 5006 (class 2604 OID 35417)
-- Name: ordenes_laboratorio id_orden; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ordenes_laboratorio ALTER COLUMN id_orden SET DEFAULT nextval('public.ordenes_laboratorio_id_orden_seq'::regclass);


--
-- TOC entry 4998 (class 2604 OID 35314)
-- Name: pacientes id_paciente; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pacientes ALTER COLUMN id_paciente SET DEFAULT nextval('public.pacientes_id_paciente_seq'::regclass);


--
-- TOC entry 4985 (class 2604 OID 34214)
-- Name: personal_administrative id_personal; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.personal_administrative ALTER COLUMN id_personal SET DEFAULT nextval('public.personal_administrative_id_personal_seq'::regclass);


--
-- TOC entry 4996 (class 2604 OID 35271)
-- Name: personal_administrativo id_personal; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.personal_administrativo ALTER COLUMN id_personal SET DEFAULT nextval('public.personal_administrativo_id_personal_seq'::regclass);


--
-- TOC entry 5021 (class 2604 OID 35592)
-- Name: procedimientos_enfermeria id_procedimiento; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.procedimientos_enfermeria ALTER COLUMN id_procedimiento SET DEFAULT nextval('public.procedimientos_enfermeria_id_procedimiento_seq'::regclass);


--
-- TOC entry 5012 (class 2604 OID 35457)
-- Name: recetas_despachadas id_despacho; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.recetas_despachadas ALTER COLUMN id_despacho SET DEFAULT nextval('public.recetas_despachadas_id_despacho_seq'::regclass);


--
-- TOC entry 4988 (class 2604 OID 35171)
-- Name: roles id_rol; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.roles ALTER COLUMN id_rol SET DEFAULT nextval('public.roles_id_rol_seq'::regclass);


--
-- TOC entry 5005 (class 2604 OID 35403)
-- Name: servicios_laboratorio id_servicio; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.servicios_laboratorio ALTER COLUMN id_servicio SET DEFAULT nextval('public.servicios_laboratorio_id_servicio_seq'::regclass);


--
-- TOC entry 5019 (class 2604 OID 35567)
-- Name: signos_vitales id_signo; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.signos_vitales ALTER COLUMN id_signo SET DEFAULT nextval('public.signos_vitales_id_signo_seq'::regclass);


--
-- TOC entry 4997 (class 2604 OID 35291)
-- Name: turnos_medicos id_turno; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.turnos_medicos ALTER COLUMN id_turno SET DEFAULT nextval('public.turnos_medicos_id_turno_seq'::regclass);


--
-- TOC entry 4989 (class 2604 OID 35182)
-- Name: usuarios id_usuario; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuarios ALTER COLUMN id_usuario SET DEFAULT nextval('public.usuarios_id_usuario_seq'::regclass);


--
-- TOC entry 5302 (class 0 OID 35349)
-- Dependencies: 244
-- Data for Name: citas_medicas; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.citas_medicas (id_cita, id_paciente, id_turno, fecha, hora_reserva, estado, nro_ficha) FROM stdin;
1	1	1	2026-06-01	08:30:00	ATENDIDO	1
3	1	3	2026-06-09	14:00:00	ATENDIDO	1
2	2	3	2026-06-02	14:30:00	ATENDIDO	1
4	1	3	2026-06-09	14:15:00	PENDIENTE	2
5	2	1	2026-06-01	08:15:00	PENDIENTE	2
6	1	2	2026-06-03	08:00:00	PENDIENTE	1
7	8	1	2026-06-08	08:00:00	PENDIENTE	1
8	10	1	2026-06-08	08:15:00	PENDIENTE	2
\.


--
-- TOC entry 5304 (class 0 OID 35373)
-- Dependencies: 246
-- Data for Name: consultas; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.consultas (id_consulta, id_historial, id_cita, fecha, diagnostico, tratamiento) FROM stdin;
1	1	1	2026-06-01	Faringoamigdalitis bacteriana aguda.	Amoxicilina 500mg c/8h por 7 días
2	1	3	2026-06-02	www	www
3	2	2	2026-06-02	ss	sss
\.


--
-- TOC entry 5288 (class 0 OID 35211)
-- Dependencies: 230
-- Data for Name: consultorios; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.consultorios (id_consultorio, numero_sala, bloque_piso, tipo_sala) FROM stdin;
1	C-1	Bloque A - PB	CONSULTA EXTERNA
2	C-2	Bloque A - 1P	CONSULTA EXTERNA
3	TRIAGE-1	Urgencias	EMERGENCIAS
4	SHOCK-ROOM	Urgencias	EMERGENCIAS
\.


--
-- TOC entry 5314 (class 0 OID 35475)
-- Dependencies: 256
-- Data for Name: detalle_receta; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.detalle_receta (id_detalle, id_despacho, id_medicamento, cantidad_entregada) FROM stdin;
1	1	1	21
2	1	2	10
3	2	1	1
4	2	1	9
5	2	2	1
\.


--
-- TOC entry 5316 (class 0 OID 35497)
-- Dependencies: 258
-- Data for Name: emergencias; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.emergencias (id_emergencia, id_paciente, id_personal, nivel_urgencia, fecha_ingreso, estado_paciente) FROM stdin;
1	2	2	ROJO	2026-05-30 21:00:00	Dolor torácico agudo con disnea - paciente estable
2	\N	2	VERDE	2026-06-02 01:40:28.588217	121566
3	\N	2	AMARILLO	2026-06-02 01:41:50.795644	ATENDIDO
\.


--
-- TOC entry 5280 (class 0 OID 34792)
-- Dependencies: 222
-- Data for Name: emergencies; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.emergencies (id_emergencia, id_paciente, id_personal, nivel_urgencia, fecha_ingreso, estado_paciente) FROM stdin;
\.


--
-- TOC entry 5318 (class 0 OID 35544)
-- Dependencies: 262
-- Data for Name: enfermeros; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.enfermeros (id_enfermero, id_usuario, ci, nombre, apellido, telefono, turno_habitual) FROM stdin;
1	9	8821456-LP	Lucía	Quispe Mamani	71234567	MAÑANA
\.


--
-- TOC entry 5286 (class 0 OID 35198)
-- Dependencies: 228
-- Data for Name: especialidades; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.especialidades (id_especialidad, nombre_especialidad, descripcion) FROM stdin;
1	Pediatría	Atención infantil
2	Cardiología	Afecciones del corazón
3	Medicina General	Consultas primarias
\.


--
-- TOC entry 5292 (class 0 OID 35249)
-- Dependencies: 234
-- Data for Name: farmaceuticos; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.farmaceuticos (id_farmaceutico, id_usuario, ci, nombre, apellido, telefono) FROM stdin;
1	5	3490122-LP	Juan	Pérez Choque	68120499
2	12	9919455-LP	Carlas	Urirate Tintaya	22490433
3	13	11125486-LP	Abel	Apaza Castellu	77589486
\.


--
-- TOC entry 5300 (class 0 OID 35332)
-- Dependencies: 242
-- Data for Name: historiales_clinicos; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.historiales_clinicos (id_historial, id_paciente, fecha_creacion) FROM stdin;
1	1	2026-01-10
2	2	2026-02-15
3	3	2026-06-06
4	4	2026-06-07
5	5	2026-06-07
6	6	2026-06-07
7	7	2026-06-07
8	8	2026-06-07
9	9	2026-06-07
10	10	2026-06-07
\.


--
-- TOC entry 5310 (class 0 OID 35439)
-- Dependencies: 252
-- Data for Name: medicamentos; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.medicamentos (id_medicamento, nombre_comercial, componente, stock_actual, stock_minimo, fecha_vencimiento) FROM stdin;
3	Ibuprofeno 400mg	Ibuprofeno	4	15	2027-08-14
4	Diclofenaco 50mg	Diclofenaco Sódico	250	50	2026-11-20
5	Losartán Potásico 50mg	Losartán	180	40	2028-02-15
6	Omeprazol 20mg	Omeprazol	300	60	2027-05-10
7	Salbutamol Inhalador	Salbutamol Sulfato	45	10	2026-10-01
8	Azitromicina 500mg	Azitromicina	85	20	2027-08-30
2	Paracetamol 500mg	Paracetamol	299	50	2028-05-20
1	Amoxicilina 500mg	Amoxicilina trihidrato	111	20	2027-12-31
\.


--
-- TOC entry 5290 (class 0 OID 35224)
-- Dependencies: 232
-- Data for Name: medicos; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.medicos (id_medico, id_usuario, ci, nombre, apellido, id_especialidad, telefono, correo) FROM stdin;
1	3	4893102-LP	Carlos	Mendoza Quispe	1	71524311	carlos@hospital.bo
2	4	5912834-OR	Ana	Restrepo Flores	2	76201922	ana@hospital.bo
3	15	9978546-LP	Abril	Machicado Ponce	2	6689574	abymachicado@gmail.com
\.


--
-- TOC entry 5308 (class 0 OID 35414)
-- Dependencies: 250
-- Data for Name: ordenes_laboratorio; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.ordenes_laboratorio (id_orden, id_consulta, id_servicio, fecha_solicitud, resultado_informe, estado_examen) FROM stdin;
1	1	1	2026-06-01	Leucocitosis moderada	COMPLETADO
\.


--
-- TOC entry 5298 (class 0 OID 35311)
-- Dependencies: 240
-- Data for Name: pacientes; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.pacientes (id_paciente, id_usuario, nombre, apellido, ci, fecha_nacimiento, telefono, direccion, codigo_asegurado) FROM stdin;
1	7	José Carlos	Uriarte Tintaya	9102431-LP	2000-04-12	77521099	Av. Busch, La Paz	SUS-UT-9102
2	\N	Saturnina	Mamani Quispe	2019344-LP	1955-10-24	60129344	Z. Alto Lima	SUS-MQ-2019
3	8	Miguel	Patty	9917586-LP	2009-02-06	22496857	Alcoreza	SUS-MP-2009
4	\N	Roberto	Condori Llusco	6382194-LP	1982-03-14	71223344	Villa Fátima, La Paz	SUS-CL-6382
5	\N	Carmen	Vargas Torres	5219483-CB	1995-07-22	65510022	Sopocachi, Av. 20 de Octubre	SUS-VT-5219
6	\N	Luis	Fernández Choque	8492100-OR	2010-11-05	78839911	El Alto, Ciudad Satélite	SUS-FC-8492
7	10	Angela	Tintaya Vela	1114589-LP	2008-07-11	73575456	Av. Buenos Aires	SUS-AT-2008
8	11	Camila	Castro Quispe	11854645-LP	2003-04-04	7798654	Av. Landaeta	SUS-CC-2003
9	14	Alejandra	Zarate Patty	11145875-LP	2002-07-19	7759486	Av. Rio Seco	SUS-AZ-2002
10	16	Evelin	Miranda Mendoza	8887566-PT	2014-01-29	66689557	Av. Llojeta ramiro castillo	SUS-EM-2014
\.


--
-- TOC entry 5278 (class 0 OID 34211)
-- Dependencies: 220
-- Data for Name: personal_administrative; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.personal_administrative (id_personal, id_usuario, ci, nombre, apellido, cargo) FROM stdin;
\.


--
-- TOC entry 5294 (class 0 OID 35268)
-- Dependencies: 236
-- Data for Name: personal_administrativo; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.personal_administrativo (id_personal, id_usuario, ci, nombre, apellido, cargo) FROM stdin;
1	2	6102933-LP	María	Delgado Apaza	RECEPCIONISTA
2	6	7012944-CB	Pedro	Mamani Condori	PERSONAL_EMERGENCIA
\.


--
-- TOC entry 5322 (class 0 OID 35589)
-- Dependencies: 266
-- Data for Name: procedimientos_enfermeria; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.procedimientos_enfermeria (id_procedimiento, id_consulta, id_enfermero, tipo_procedimiento, descripcion, fecha_ejecucion) FROM stdin;
1	1	1	INYECCION	Administración de Amoxicilina IM 1g según indicación médica. Paciente tolera sin reacciones.	2026-06-06 16:41:20.381361
\.


--
-- TOC entry 5312 (class 0 OID 35454)
-- Dependencies: 254
-- Data for Name: recetas_despachadas; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.recetas_despachadas (id_despacho, id_consulta, id_farmaceutico, fecha_despacho) FROM stdin;
1	1	1	2026-06-01 10:15:22
2	2	1	2026-06-02 01:17:42.7024
\.


--
-- TOC entry 5282 (class 0 OID 35168)
-- Dependencies: 224
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.roles (id_rol, nombre_rol, descripcion) FROM stdin;
1	ADMINISTRADOR	Acceso total al sistema
2	RECEPCIONISTA	Gestiona citas y admisión de pacientes
3	MEDICO	Atención médica y diagnóstico
4	FARMACEUTICO	Despacho de medicamentos y control de stock
5	PERSONAL_EMERGENCIA	Registro de urgencias y triage
6	PACIENTE	Acceso a su historial vía móvil
7	ENFERMERO	Toma de signos vitales y procedimientos clínicos
\.


--
-- TOC entry 5306 (class 0 OID 35400)
-- Dependencies: 248
-- Data for Name: servicios_laboratorio; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.servicios_laboratorio (id_servicio, nombre_servicio, costo_bolivianos, requisitos) FROM stdin;
1	Hemograma Completo	35.00	8 horas de ayuno
2	Examen General de Orina	20.00	Primera muestra de la mañana
3	Radiografía de Tórax	60.00	Retirar objetos metálicos
\.


--
-- TOC entry 5320 (class 0 OID 35564)
-- Dependencies: 264
-- Data for Name: signos_vitales; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.signos_vitales (id_signo, id_cita, id_enfermero, presion_arterial, temperatura, frecuencia_cardiaca, saturacion_oxigeno, peso_kg, talla_cm, observacion, fecha_registro) FROM stdin;
1	2	1	130/85	37.2	88	96	72.50	165.00	Paciente refiere dolor leve en el pecho al respirar profundo.	2026-06-06 16:41:20.381361
\.


--
-- TOC entry 5296 (class 0 OID 35288)
-- Dependencies: 238
-- Data for Name: turnos_medicos; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.turnos_medicos (id_turno, id_medico, id_consultorio, dia_semana, hora_entrada, hora_salida) FROM stdin;
1	1	1	LUNES	08:00:00	12:00:00
2	1	1	MIERCOLES	08:00:00	12:00:00
3	2	2	MARTES	14:00:00	18:00:00
\.


--
-- TOC entry 5284 (class 0 OID 35179)
-- Dependencies: 226
-- Data for Name: usuarios; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.usuarios (id_usuario, username, password_hash, id_rol, estado) FROM stdin;
1	admin.hospital	hash_admin_123	1	ACTIVO
2	maria.recepcion	hash_recep_123	2	ACTIVO
3	carlos.mendoza	hash_med_123	3	ACTIVO
4	ana.restrepo	hash_med_456	3	ACTIVO
5	juan.farmacia	hash_farm_123	4	ACTIVO
6	pedro.triage	hash_emerg_123	5	ACTIVO
7	paciente.jose	hash_pac_123	6	ACTIVO
8	paciente_9917586lp	pac2009	6	ACTIVO
9	lucia.enfermera	hash_enf_123	7	ACTIVO
10	paciente_1114589lp	pac2008	6	ACTIVO
11	paciente_11854645lp	pac2003	6	ACTIVO
12	carla.farmacia	hash_farm_789	4	ACTIVO
13	abel.farmacia	$2b$10$asKG0LxlJ3gxfKGpPagYRO3KhLdQB1IVtkEFxh9kflV4txzz4Phfi	4	ACTIVO
14	paciente_11145875lp	$2b$10$c4qsW50Y8G0WlytE9YCRzuNiQct6RBAslFT6T1T5/4OxqIZ1ViyFC	6	ACTIVO
15	Abril.Machicado	$2b$10$zWMbpEZLMvg6Zh96ZrgmNOqHgRWzISaIbZUvcPONeVmcE23jpey96	3	ACTIVO
16	paciente_8887566pt	$2b$10$BJbNMRtZVHUxTMQO9YJBA.VeOsaGRk9udeGVGk.PskO2rgjaID6rW	6	ACTIVO
\.


--
-- TOC entry 5405 (class 0 OID 0)
-- Dependencies: 243
-- Name: citas_medicas_id_cita_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.citas_medicas_id_cita_seq', 8, true);


--
-- TOC entry 5406 (class 0 OID 0)
-- Dependencies: 245
-- Name: consultas_id_consulta_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.consultas_id_consulta_seq', 3, true);


--
-- TOC entry 5407 (class 0 OID 0)
-- Dependencies: 229
-- Name: consultorios_id_consultorio_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.consultorios_id_consultorio_seq', 4, true);


--
-- TOC entry 5408 (class 0 OID 0)
-- Dependencies: 255
-- Name: detalle_receta_id_detalle_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.detalle_receta_id_detalle_seq', 5, true);


--
-- TOC entry 5409 (class 0 OID 0)
-- Dependencies: 257
-- Name: emergencias_id_emergencia_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.emergencias_id_emergencia_seq', 3, true);


--
-- TOC entry 5410 (class 0 OID 0)
-- Dependencies: 221
-- Name: emergencies_id_emergencia_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.emergencies_id_emergencia_seq', 1, false);


--
-- TOC entry 5411 (class 0 OID 0)
-- Dependencies: 261
-- Name: enfermeros_id_enfermero_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.enfermeros_id_enfermero_seq', 1, true);


--
-- TOC entry 5412 (class 0 OID 0)
-- Dependencies: 227
-- Name: especialidades_id_especialidad_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.especialidades_id_especialidad_seq', 3, true);


--
-- TOC entry 5413 (class 0 OID 0)
-- Dependencies: 233
-- Name: farmaceuticos_id_farmaceutico_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.farmaceuticos_id_farmaceutico_seq', 3, true);


--
-- TOC entry 5414 (class 0 OID 0)
-- Dependencies: 241
-- Name: historiales_clinicos_id_historial_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.historiales_clinicos_id_historial_seq', 10, true);


--
-- TOC entry 5415 (class 0 OID 0)
-- Dependencies: 251
-- Name: medicamentos_id_medicamento_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.medicamentos_id_medicamento_seq', 8, true);


--
-- TOC entry 5416 (class 0 OID 0)
-- Dependencies: 231
-- Name: medicos_id_medico_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.medicos_id_medico_seq', 3, true);


--
-- TOC entry 5417 (class 0 OID 0)
-- Dependencies: 249
-- Name: ordenes_laboratorio_id_orden_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.ordenes_laboratorio_id_orden_seq', 1, true);


--
-- TOC entry 5418 (class 0 OID 0)
-- Dependencies: 239
-- Name: pacientes_id_paciente_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.pacientes_id_paciente_seq', 10, true);


--
-- TOC entry 5419 (class 0 OID 0)
-- Dependencies: 219
-- Name: personal_administrative_id_personal_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.personal_administrative_id_personal_seq', 1, false);


--
-- TOC entry 5420 (class 0 OID 0)
-- Dependencies: 235
-- Name: personal_administrativo_id_personal_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.personal_administrativo_id_personal_seq', 2, true);


--
-- TOC entry 5421 (class 0 OID 0)
-- Dependencies: 265
-- Name: procedimientos_enfermeria_id_procedimiento_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.procedimientos_enfermeria_id_procedimiento_seq', 1, true);


--
-- TOC entry 5422 (class 0 OID 0)
-- Dependencies: 253
-- Name: recetas_despachadas_id_despacho_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.recetas_despachadas_id_despacho_seq', 2, true);


--
-- TOC entry 5423 (class 0 OID 0)
-- Dependencies: 223
-- Name: roles_id_rol_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.roles_id_rol_seq', 7, true);


--
-- TOC entry 5424 (class 0 OID 0)
-- Dependencies: 247
-- Name: servicios_laboratorio_id_servicio_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.servicios_laboratorio_id_servicio_seq', 3, true);


--
-- TOC entry 5425 (class 0 OID 0)
-- Dependencies: 263
-- Name: signos_vitales_id_signo_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.signos_vitales_id_signo_seq', 1, true);


--
-- TOC entry 5426 (class 0 OID 0)
-- Dependencies: 237
-- Name: turnos_medicos_id_turno_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.turnos_medicos_id_turno_seq', 3, true);


--
-- TOC entry 5427 (class 0 OID 0)
-- Dependencies: 225
-- Name: usuarios_id_usuario_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.usuarios_id_usuario_seq', 16, true);


--
-- TOC entry 5072 (class 2606 OID 35361)
-- Name: citas_medicas citas_medicas_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.citas_medicas
    ADD CONSTRAINT citas_medicas_pkey PRIMARY KEY (id_cita);


--
-- TOC entry 5074 (class 2606 OID 35388)
-- Name: consultas consultas_id_cita_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.consultas
    ADD CONSTRAINT consultas_id_cita_key UNIQUE (id_cita);


--
-- TOC entry 5076 (class 2606 OID 35386)
-- Name: consultas consultas_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.consultas
    ADD CONSTRAINT consultas_pkey PRIMARY KEY (id_consulta);


--
-- TOC entry 5044 (class 2606 OID 35222)
-- Name: consultorios consultorios_numero_sala_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.consultorios
    ADD CONSTRAINT consultorios_numero_sala_key UNIQUE (numero_sala);


--
-- TOC entry 5046 (class 2606 OID 35220)
-- Name: consultorios consultorios_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.consultorios
    ADD CONSTRAINT consultorios_pkey PRIMARY KEY (id_consultorio);


--
-- TOC entry 5088 (class 2606 OID 35485)
-- Name: detalle_receta detalle_receta_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.detalle_receta
    ADD CONSTRAINT detalle_receta_pkey PRIMARY KEY (id_detalle);


--
-- TOC entry 5090 (class 2606 OID 35509)
-- Name: emergencias emergencias_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.emergencias
    ADD CONSTRAINT emergencias_pkey PRIMARY KEY (id_emergencia);


--
-- TOC entry 5030 (class 2606 OID 34802)
-- Name: emergencies emergencies_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.emergencies
    ADD CONSTRAINT emergencies_pkey PRIMARY KEY (id_emergencia);


--
-- TOC entry 5092 (class 2606 OID 35557)
-- Name: enfermeros enfermeros_ci_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enfermeros
    ADD CONSTRAINT enfermeros_ci_key UNIQUE (ci);


--
-- TOC entry 5094 (class 2606 OID 35555)
-- Name: enfermeros enfermeros_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enfermeros
    ADD CONSTRAINT enfermeros_pkey PRIMARY KEY (id_enfermero);


--
-- TOC entry 5040 (class 2606 OID 35209)
-- Name: especialidades especialidades_nombre_especialidad_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.especialidades
    ADD CONSTRAINT especialidades_nombre_especialidad_key UNIQUE (nombre_especialidad);


--
-- TOC entry 5042 (class 2606 OID 35207)
-- Name: especialidades especialidades_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.especialidades
    ADD CONSTRAINT especialidades_pkey PRIMARY KEY (id_especialidad);


--
-- TOC entry 5052 (class 2606 OID 35261)
-- Name: farmaceuticos farmaceuticos_ci_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.farmaceuticos
    ADD CONSTRAINT farmaceuticos_ci_key UNIQUE (ci);


--
-- TOC entry 5054 (class 2606 OID 35259)
-- Name: farmaceuticos farmaceuticos_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.farmaceuticos
    ADD CONSTRAINT farmaceuticos_pkey PRIMARY KEY (id_farmaceutico);


--
-- TOC entry 5068 (class 2606 OID 35342)
-- Name: historiales_clinicos historiales_clinicos_id_paciente_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.historiales_clinicos
    ADD CONSTRAINT historiales_clinicos_id_paciente_key UNIQUE (id_paciente);


--
-- TOC entry 5070 (class 2606 OID 35340)
-- Name: historiales_clinicos historiales_clinicos_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.historiales_clinicos
    ADD CONSTRAINT historiales_clinicos_pkey PRIMARY KEY (id_historial);


--
-- TOC entry 5084 (class 2606 OID 35452)
-- Name: medicamentos medicamentos_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.medicamentos
    ADD CONSTRAINT medicamentos_pkey PRIMARY KEY (id_medicamento);


--
-- TOC entry 5048 (class 2606 OID 35237)
-- Name: medicos medicos_ci_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.medicos
    ADD CONSTRAINT medicos_ci_key UNIQUE (ci);


--
-- TOC entry 5050 (class 2606 OID 35235)
-- Name: medicos medicos_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.medicos
    ADD CONSTRAINT medicos_pkey PRIMARY KEY (id_medico);


--
-- TOC entry 5082 (class 2606 OID 35427)
-- Name: ordenes_laboratorio ordenes_laboratorio_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ordenes_laboratorio
    ADD CONSTRAINT ordenes_laboratorio_pkey PRIMARY KEY (id_orden);


--
-- TOC entry 5062 (class 2606 OID 35323)
-- Name: pacientes pacientes_ci_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pacientes
    ADD CONSTRAINT pacientes_ci_key UNIQUE (ci);


--
-- TOC entry 5064 (class 2606 OID 35325)
-- Name: pacientes pacientes_codigo_asegurado_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pacientes
    ADD CONSTRAINT pacientes_codigo_asegurado_key UNIQUE (codigo_asegurado);


--
-- TOC entry 5066 (class 2606 OID 35321)
-- Name: pacientes pacientes_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pacientes
    ADD CONSTRAINT pacientes_pkey PRIMARY KEY (id_paciente);


--
-- TOC entry 5026 (class 2606 OID 34224)
-- Name: personal_administrative personal_administrative_ci_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.personal_administrative
    ADD CONSTRAINT personal_administrative_ci_key UNIQUE (ci);


--
-- TOC entry 5028 (class 2606 OID 34222)
-- Name: personal_administrative personal_administrative_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.personal_administrative
    ADD CONSTRAINT personal_administrative_pkey PRIMARY KEY (id_personal);


--
-- TOC entry 5056 (class 2606 OID 35281)
-- Name: personal_administrativo personal_administrativo_ci_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.personal_administrativo
    ADD CONSTRAINT personal_administrativo_ci_key UNIQUE (ci);


--
-- TOC entry 5058 (class 2606 OID 35279)
-- Name: personal_administrativo personal_administrativo_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.personal_administrativo
    ADD CONSTRAINT personal_administrativo_pkey PRIMARY KEY (id_personal);


--
-- TOC entry 5100 (class 2606 OID 35602)
-- Name: procedimientos_enfermeria procedimientos_enfermeria_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.procedimientos_enfermeria
    ADD CONSTRAINT procedimientos_enfermeria_pkey PRIMARY KEY (id_procedimiento);


--
-- TOC entry 5086 (class 2606 OID 35463)
-- Name: recetas_despachadas recetas_despachadas_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.recetas_despachadas
    ADD CONSTRAINT recetas_despachadas_pkey PRIMARY KEY (id_despacho);


--
-- TOC entry 5032 (class 2606 OID 35177)
-- Name: roles roles_nombre_rol_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_nombre_rol_key UNIQUE (nombre_rol);


--
-- TOC entry 5034 (class 2606 OID 35175)
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id_rol);


--
-- TOC entry 5078 (class 2606 OID 35412)
-- Name: servicios_laboratorio servicios_laboratorio_nombre_servicio_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.servicios_laboratorio
    ADD CONSTRAINT servicios_laboratorio_nombre_servicio_key UNIQUE (nombre_servicio);


--
-- TOC entry 5080 (class 2606 OID 35410)
-- Name: servicios_laboratorio servicios_laboratorio_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.servicios_laboratorio
    ADD CONSTRAINT servicios_laboratorio_pkey PRIMARY KEY (id_servicio);


--
-- TOC entry 5096 (class 2606 OID 35577)
-- Name: signos_vitales signos_vitales_id_cita_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.signos_vitales
    ADD CONSTRAINT signos_vitales_id_cita_key UNIQUE (id_cita);


--
-- TOC entry 5098 (class 2606 OID 35575)
-- Name: signos_vitales signos_vitales_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.signos_vitales
    ADD CONSTRAINT signos_vitales_pkey PRIMARY KEY (id_signo);


--
-- TOC entry 5060 (class 2606 OID 35299)
-- Name: turnos_medicos turnos_medicos_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.turnos_medicos
    ADD CONSTRAINT turnos_medicos_pkey PRIMARY KEY (id_turno);


--
-- TOC entry 5036 (class 2606 OID 35189)
-- Name: usuarios usuarios_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_pkey PRIMARY KEY (id_usuario);


--
-- TOC entry 5038 (class 2606 OID 35191)
-- Name: usuarios usuarios_username_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_username_key UNIQUE (username);


--
-- TOC entry 5105 (class 2606 OID 35282)
-- Name: personal_administrativo fk_admin_usuario; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.personal_administrativo
    ADD CONSTRAINT fk_admin_usuario FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- TOC entry 5110 (class 2606 OID 35362)
-- Name: citas_medicas fk_cita_paciente; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.citas_medicas
    ADD CONSTRAINT fk_cita_paciente FOREIGN KEY (id_paciente) REFERENCES public.pacientes(id_paciente) ON DELETE CASCADE;


--
-- TOC entry 5111 (class 2606 OID 35367)
-- Name: citas_medicas fk_cita_turno; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.citas_medicas
    ADD CONSTRAINT fk_cita_turno FOREIGN KEY (id_turno) REFERENCES public.turnos_medicos(id_turno) ON DELETE RESTRICT;


--
-- TOC entry 5112 (class 2606 OID 35394)
-- Name: consultas fk_consulta_cita; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.consultas
    ADD CONSTRAINT fk_consulta_cita FOREIGN KEY (id_cita) REFERENCES public.citas_medicas(id_cita) ON DELETE RESTRICT;


--
-- TOC entry 5113 (class 2606 OID 35389)
-- Name: consultas fk_consulta_historial; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.consultas
    ADD CONSTRAINT fk_consulta_historial FOREIGN KEY (id_historial) REFERENCES public.historiales_clinicos(id_historial) ON DELETE RESTRICT;


--
-- TOC entry 5118 (class 2606 OID 35486)
-- Name: detalle_receta fk_detalle_despacho; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.detalle_receta
    ADD CONSTRAINT fk_detalle_despacho FOREIGN KEY (id_despacho) REFERENCES public.recetas_despachadas(id_despacho) ON DELETE CASCADE;


--
-- TOC entry 5119 (class 2606 OID 35491)
-- Name: detalle_receta fk_detalle_medicamento; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.detalle_receta
    ADD CONSTRAINT fk_detalle_medicamento FOREIGN KEY (id_medicamento) REFERENCES public.medicamentos(id_medicamento) ON DELETE RESTRICT;


--
-- TOC entry 5120 (class 2606 OID 35510)
-- Name: emergencias fk_emergencia_paciente; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.emergencias
    ADD CONSTRAINT fk_emergencia_paciente FOREIGN KEY (id_paciente) REFERENCES public.pacientes(id_paciente) ON DELETE SET NULL;


--
-- TOC entry 5121 (class 2606 OID 35515)
-- Name: emergencias fk_emergencia_personal; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.emergencias
    ADD CONSTRAINT fk_emergencia_personal FOREIGN KEY (id_personal) REFERENCES public.personal_administrativo(id_personal) ON DELETE RESTRICT;


--
-- TOC entry 5122 (class 2606 OID 35558)
-- Name: enfermeros fk_enfermero_usuario; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enfermeros
    ADD CONSTRAINT fk_enfermero_usuario FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- TOC entry 5104 (class 2606 OID 35262)
-- Name: farmaceuticos fk_farmaceutico_usuario; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.farmaceuticos
    ADD CONSTRAINT fk_farmaceutico_usuario FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- TOC entry 5109 (class 2606 OID 35343)
-- Name: historiales_clinicos fk_historial_paciente; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.historiales_clinicos
    ADD CONSTRAINT fk_historial_paciente FOREIGN KEY (id_paciente) REFERENCES public.pacientes(id_paciente) ON DELETE RESTRICT;


--
-- TOC entry 5102 (class 2606 OID 35243)
-- Name: medicos fk_medico_especialidad; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.medicos
    ADD CONSTRAINT fk_medico_especialidad FOREIGN KEY (id_especialidad) REFERENCES public.especialidades(id_especialidad) ON DELETE RESTRICT;


--
-- TOC entry 5103 (class 2606 OID 35238)
-- Name: medicos fk_medico_usuario; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.medicos
    ADD CONSTRAINT fk_medico_usuario FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- TOC entry 5114 (class 2606 OID 35428)
-- Name: ordenes_laboratorio fk_orden_consulta; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ordenes_laboratorio
    ADD CONSTRAINT fk_orden_consulta FOREIGN KEY (id_consulta) REFERENCES public.consultas(id_consulta) ON DELETE CASCADE;


--
-- TOC entry 5115 (class 2606 OID 35433)
-- Name: ordenes_laboratorio fk_orden_servicio; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ordenes_laboratorio
    ADD CONSTRAINT fk_orden_servicio FOREIGN KEY (id_servicio) REFERENCES public.servicios_laboratorio(id_servicio) ON DELETE RESTRICT;


--
-- TOC entry 5108 (class 2606 OID 35326)
-- Name: pacientes fk_paciente_usuario; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pacientes
    ADD CONSTRAINT fk_paciente_usuario FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE SET NULL;


--
-- TOC entry 5125 (class 2606 OID 35603)
-- Name: procedimientos_enfermeria fk_proc_consulta; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.procedimientos_enfermeria
    ADD CONSTRAINT fk_proc_consulta FOREIGN KEY (id_consulta) REFERENCES public.consultas(id_consulta) ON DELETE CASCADE;


--
-- TOC entry 5126 (class 2606 OID 35608)
-- Name: procedimientos_enfermeria fk_proc_enfermero; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.procedimientos_enfermeria
    ADD CONSTRAINT fk_proc_enfermero FOREIGN KEY (id_enfermero) REFERENCES public.enfermeros(id_enfermero) ON DELETE RESTRICT;


--
-- TOC entry 5116 (class 2606 OID 35464)
-- Name: recetas_despachadas fk_receta_consulta; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.recetas_despachadas
    ADD CONSTRAINT fk_receta_consulta FOREIGN KEY (id_consulta) REFERENCES public.consultas(id_consulta) ON DELETE RESTRICT;


--
-- TOC entry 5117 (class 2606 OID 35469)
-- Name: recetas_despachadas fk_receta_farmaceutico; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.recetas_despachadas
    ADD CONSTRAINT fk_receta_farmaceutico FOREIGN KEY (id_farmaceutico) REFERENCES public.farmaceuticos(id_farmaceutico) ON DELETE RESTRICT;


--
-- TOC entry 5123 (class 2606 OID 35578)
-- Name: signos_vitales fk_signos_cita; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.signos_vitales
    ADD CONSTRAINT fk_signos_cita FOREIGN KEY (id_cita) REFERENCES public.citas_medicas(id_cita) ON DELETE CASCADE;


--
-- TOC entry 5124 (class 2606 OID 35583)
-- Name: signos_vitales fk_signos_enfermero; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.signos_vitales
    ADD CONSTRAINT fk_signos_enfermero FOREIGN KEY (id_enfermero) REFERENCES public.enfermeros(id_enfermero) ON DELETE RESTRICT;


--
-- TOC entry 5106 (class 2606 OID 35305)
-- Name: turnos_medicos fk_turno_consultorio; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.turnos_medicos
    ADD CONSTRAINT fk_turno_consultorio FOREIGN KEY (id_consultorio) REFERENCES public.consultorios(id_consultorio) ON DELETE RESTRICT;


--
-- TOC entry 5107 (class 2606 OID 35300)
-- Name: turnos_medicos fk_turno_medico; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.turnos_medicos
    ADD CONSTRAINT fk_turno_medico FOREIGN KEY (id_medico) REFERENCES public.medicos(id_medico) ON DELETE CASCADE;


--
-- TOC entry 5101 (class 2606 OID 35192)
-- Name: usuarios fk_usuario_rol; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT fk_usuario_rol FOREIGN KEY (id_rol) REFERENCES public.roles(id_rol) ON DELETE RESTRICT;


--
-- TOC entry 5328 (class 0 OID 0)
-- Dependencies: 5
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: pg_database_owner
--





-- Dependencies: 244
-- Name: TABLE citas_medicas; Type: ACL; Schema: public; Owner: postgres
--



--
-- TOC entry 5386 (class 0 OID 0)
-- Dependencies: 253
-- Name: SEQUENCE recetas_despachadas_id_despacho_seq; Type: ACL; Schema: public; Owner: postgres
--



--
-- TOC entry 5390 (class 0 OID 0)
-- Dependencies: 248
-- Name: TABLE servicios_laboratorio; Type: ACL; Schema: public; Owner: postgres
--






--
-- TOC entry 5398 (class 0 OID 0)
-- Dependencies: 237
-- Name: SEQUENCE turnos_medicos_id_turno_seq; Type: ACL; Schema: public; Owner: postgres
--




--
-- TOC entry 5402 (class 0 OID 0)
-- Dependencies: 260
-- Name: TABLE vista_agenda_diaria; Type: ACL; Schema: public; Owner: postgres
--




--
-- TOC entry 2179 (class 826 OID 35523)
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: postgres
--



--
-- TOC entry 2178 (class 826 OID 35522)
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: postgres



-- Completed on 2026-06-07 18:11:29

--
-- PostgreSQL database dump complete
--

\unrestrict XXAhvGPce0Y1UhC9H9Juvbdu1bIbeFepGpxaG3sfuXn1qXdtFIabsz5zhtQTlzk

